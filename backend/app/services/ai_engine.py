"""AI logic tier: reasoning-quality classification and misconception vector matching.

Uses HuggingFace Transformers (`xlm-roberta-base` fine-tuned 3-way head) and
Sentence-Transformers (`paraphrase-multilingual-mpnet-base-v2`) with pgvector
cosine-distance search (`<=>`) against `Misconception.prototype_embedding`.
"""

from __future__ import annotations

import hashlib
import logging
import re
import threading
from dataclasses import dataclass

import numpy as np
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.misconception import Misconception

logger = logging.getLogger(__name__)

REASONING_LABELS: dict[int, str] = {0: "Flawed", 1: "Partial", 2: "Sound"}
EMBEDDING_DIM = 768


@dataclass(frozen=True)
class ReasoningPrediction:
    """Structured output from the reasoning-quality classifier."""

    score: int
    label: str
    confidence: float


@dataclass(frozen=True)
class MisconceptionMatch:
    """Top misconception hit above the configured similarity threshold."""

    misconception_id: str
    code: str
    similarity: float
    distance: float


class ReasoningClassifier:
    """Singleton XLM-RoBERTa classifier mapping explanations to 0 / 1 / 2.

    Loads a fine-tuned (or base 3-label) HuggingFace checkpoint once per process.
    When `AI_MODE=heuristic` or Transformers/Torch are unavailable, falls back to
    a deterministic English cue scorer so the API remains bootable offline.
    """

    _instance: ReasoningClassifier | None = None
    _lock = threading.Lock()

    def __new__(cls) -> ReasoningClassifier:
        """Return the process-wide singleton instance."""
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    instance = super().__new__(cls)
                    instance._initialized = False  # type: ignore[attr-defined]
                    cls._instance = instance
        return cls._instance

    def __init__(self) -> None:
        """Lazy-load the Transformers model on first construction only."""
        if getattr(self, "_initialized", False):
            return
        self._tokenizer = None
        self._model = None
        self._device = "cpu"
        self._use_transformers = False
        self._load_model()
        self._initialized = True

    def _load_model(self) -> None:
        """Attempt to load the configured XLM-RoBERTa sequence classifier."""
        settings = get_settings()
        if settings.ai_mode != "transformers":
            logger.info("ReasoningClassifier using heuristic mode (AI_MODE=%s).", settings.ai_mode)
            return
        try:
            import torch
            from transformers import AutoModelForSequenceClassification, AutoTokenizer

            model_name = settings.reasoning_model_name
            self._tokenizer = AutoTokenizer.from_pretrained(model_name)
            self._model = AutoModelForSequenceClassification.from_pretrained(
                model_name,
                num_labels=3,
            )
            self._model.eval()
            self._device = "cuda" if torch.cuda.is_available() else "cpu"
            self._model.to(self._device)
            self._use_transformers = True
            logger.info("ReasoningClassifier loaded '%s' on %s.", model_name, self._device)
        except Exception as exc:  # noqa: BLE001 — keep API alive if weights missing
            logger.warning("ReasoningClassifier falling back to heuristic: %s", exc)
            self._use_transformers = False

    def predict(self, explanation: str) -> ReasoningPrediction:
        """Predict reasoning quality score/label for an English explanation."""
        text = explanation.strip()
        if not text:
            return ReasoningPrediction(score=0, label=REASONING_LABELS[0], confidence=1.0)

        if self._use_transformers and self._model is not None and self._tokenizer is not None:
            return self._predict_transformers(text)
        return self._predict_heuristic(text)

    def _predict_transformers(self, text: str) -> ReasoningPrediction:
        """Run the HuggingFace model forward pass and map logits to 0/1/2."""
        import torch
        from torch.nn.functional import softmax

        assert self._tokenizer is not None and self._model is not None
        inputs = self._tokenizer(
            text,
            return_tensors="pt",
            truncation=True,
            max_length=256,
            padding=True,
        )
        inputs = {k: v.to(self._device) for k, v in inputs.items()}
        with torch.no_grad():
            logits = self._model(**inputs).logits
            probs = softmax(logits, dim=-1)[0]
            score = int(torch.argmax(probs).item())
            confidence = float(probs[score].item())
        score = max(0, min(2, score))
        return ReasoningPrediction(score=score, label=REASONING_LABELS[score], confidence=confidence)

    def _predict_heuristic(self, text: str) -> ReasoningPrediction:
        """Offline stand-in scorer used when Transformers weights are unavailable."""
        tokens = re.findall(r"[a-zA-Z0-9/]+", text.lower())
        cues = {
            "because",
            "first",
            "then",
            "so",
            "therefore",
            "add",
            "subtract",
            "multiply",
            "divide",
            "denominator",
            "numerator",
            "equals",
            "fraction",
        }
        cue_hits = len(set(tokens) & cues)
        has_number = any(re.fullmatch(r"\d+(\.\d+)?", t) for t in tokens)
        length_ok = len(tokens) >= 8

        points = int(length_ok) + int(cue_hits >= 2) + int(has_number) + int(cue_hits >= 1)
        if points >= 3 and length_ok:
            score = 2
            confidence = 0.75
        elif points >= 2:
            score = 1
            confidence = 0.7
        else:
            score = 0
            confidence = 0.8
        return ReasoningPrediction(score=score, label=REASONING_LABELS[score], confidence=confidence)


class MisconceptionMatcher:
    """Embed student explanations and match misconceptions via pgvector cosine distance."""

    def __init__(self) -> None:
        """Prepare the SBERT encoder (lazy) using the configured model name."""
        self._model = None
        self._use_sbert = False
        self._ensure_encoder()

    def _ensure_encoder(self) -> None:
        """Load paraphrase-multilingual-mpnet-base-v2 when AI_MODE=transformers."""
        settings = get_settings()
        if settings.ai_mode != "transformers":
            return
        try:
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(settings.embedding_model_name)
            self._use_sbert = True
            logger.info("MisconceptionMatcher loaded '%s'.", settings.embedding_model_name)
        except Exception as exc:  # noqa: BLE001
            logger.warning("MisconceptionMatcher falling back to hashed embeddings: %s", exc)
            self._use_sbert = False

    def embed(self, text: str) -> list[float]:
        """Return a unit-normalized 768-d dense embedding for student_explanation."""
        cleaned = text.strip()
        if not cleaned:
            return [0.0] * EMBEDDING_DIM

        if self._use_sbert and self._model is not None:
            vector = self._model.encode(cleaned, normalize_embeddings=True)
            return [float(x) for x in vector.tolist()]

        return self._hash_embed(cleaned)

    def _hash_embed(self, text: str) -> list[float]:
        """Deterministic hashed bag-of-tokens embedding used for offline demos/tests."""
        vec = np.zeros(EMBEDDING_DIM, dtype=np.float64)
        tokens = re.findall(r"[a-zA-Z0-9/\.\-]+", text.lower())
        for tok in tokens:
            digest = hashlib.sha256(tok.encode("utf-8")).digest()
            idx = int.from_bytes(digest[:4], "little") % EMBEDDING_DIM
            sign = 1.0 if digest[4] % 2 == 0 else -1.0
            weight = 1.0 + digest[5] / 255.0
            vec[idx] += sign * weight
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec.tolist()

    async def find_top_match(
        self,
        session: AsyncSession,
        explanation: str,
        *,
        topic: str | None = None,
    ) -> MisconceptionMatch | None:
        """Find the nearest misconception if cosine similarity exceeds the threshold.

        pgvector cosine distance (`<=>`) relates to similarity as:
        similarity = 1 - distance. A similarity floor of 0.70 means distance < 0.30.
        """
        settings = get_settings()
        embedding = self.embed(explanation)
        max_distance = 1.0 - settings.misconception_similarity_threshold

        distance_expr = Misconception.prototype_embedding.cosine_distance(embedding)
        stmt = select(Misconception, distance_expr.label("distance")).order_by(distance_expr).limit(1)
        if topic:
            stmt = (
                select(Misconception, distance_expr.label("distance"))
                .where(Misconception.topic == topic)
                .order_by(distance_expr)
                .limit(1)
            )

        result = await session.execute(stmt)
        row = result.first()
        if row is None:
            return None

        misconception, distance = row
        distance_f = float(distance)
        similarity = 1.0 - distance_f
        if distance_f > max_distance:
            return None

        return MisconceptionMatch(
            misconception_id=misconception.id,
            code=misconception.code,
            similarity=round(similarity, 4),
            distance=round(distance_f, 4),
        )


def get_reasoning_classifier() -> ReasoningClassifier:
    """Return the singleton ReasoningClassifier instance."""
    return ReasoningClassifier()


def get_misconception_matcher() -> MisconceptionMatcher:
    """Construct a MisconceptionMatcher (encoder is lazy / cached on the instance)."""
    return MisconceptionMatcher()
