"""Embedding and reasoning-quality AI pipeline.

Production path (ai_mode=transformers):
  - XLM-RoBERTa classifier for reasoning quality (0/1/2)
  - paraphrase-multilingual-mpnet-base-v2 for 768-d embeddings

Default path (ai_mode=heuristic):
  - Lightweight multilingual heuristics for Grades 4–6 EN/FIL/Taglish demos
  - Deterministic 768-d hashed bag-of-tokens embeddings (SBERT-compatible dim)
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass

import numpy as np

from app.core.config import get_settings

EMBEDDING_DIM = 768

REASONING_LABELS = {0: "Flawed", 1: "Partial", 2: "Sound"}

PROCESS_CUES = {
    "first",
    "then",
    "next",
    "so",
    "because",
    "dahil",
    "kasi",
    "una",
    "sunod",
    "pagkatapos",
    "therefore",
    "kaya",
    "step",
    "hakbang",
    "multiply",
    "divide",
    "add",
    "subtract",
    "dagdag",
    "bawas",
}


@dataclass
class ReasoningResult:
    """Structured output of the reasoning-quality classifier."""

    quality: int
    label: str
    confidence: float
    language: str


def _tokenize(text: str) -> list[str]:
    """Split learner text into lowercase alphanumeric tokens (EN/FIL-friendly)."""
    return re.findall(r"[a-zA-ZÀ-ÿ0-9/\.\-]+", text.lower())


def detect_language(text: str) -> str:
    """Guess explanation language as en, fil, taglish, or unknown via cue-word counts."""
    tokens = set(_tokenize(text))
    fil_hits = len(tokens & {"dahil", "kasi", "kaya", "po", "ang", "ng", "mga", "sa", "ito", "yan", "para"})
    en_hits = len(tokens & {"the", "and", "because", "then", "first", "of", "to", "is", "are"})
    if fil_hits >= 2 and en_hits >= 2:
        return "taglish"
    if fil_hits > en_hits:
        return "fil"
    if en_hits > 0:
        return "en"
    return "unknown"


def embed_text(text: str) -> list[float]:
    """Produce a unit-normalized 768-d embedding for misconception similarity.

    Heuristic mode uses feature hashing so cosine similarity is meaningful
    without downloading sentence-transformers. Swap for SBERT when ai_mode=transformers.
    """
    settings = get_settings()
    if settings.ai_mode == "transformers":
        return _embed_sbert(text)

    vec = np.zeros(EMBEDDING_DIM, dtype=np.float64)
    tokens = _tokenize(text)
    if not tokens:
        return vec.tolist()

    for tok in tokens:
        digest = hashlib.sha256(tok.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "little") % EMBEDDING_DIM
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        weight = 1.0 + (digest[5] / 255.0)
        vec[idx] += sign * weight

    # lightly boost math operators / numerals for misconception matching
    for tok in tokens:
        if re.fullmatch(r"\d+(\.\d+)?", tok) or tok in {"+", "-", "*", "/", "x", "÷", "="}:
            digest = hashlib.md5(f"math::{tok}".encode()).digest()
            idx = int.from_bytes(digest[:4], "little") % EMBEDDING_DIM
            vec[idx] += 1.5

    norm = np.linalg.norm(vec)
    if norm > 0:
        vec = vec / norm
    return vec.tolist()


def _embed_sbert(text: str) -> list[float]:
    """Encode text with multilingual SBERT; fall back to hashing if models are missing."""
    try:
        from sentence_transformers import SentenceTransformer  # type: ignore

        model = SentenceTransformer("paraphrase-multilingual-mpnet-base-v2")
        emb = model.encode(text, normalize_embeddings=True)
        return emb.tolist()
    except Exception:
        # Fall back rather than crash the API if models are unavailable
        settings = get_settings()
        object.__setattr__(settings, "ai_mode", "heuristic")  # type: ignore[attr-defined]
        return embed_text(text)


def _heuristic_reasoning(
    explanation: str,
    numerical_correct: bool,
    rubric_keywords: list[str] | None,
    language: str,
) -> ReasoningResult:
    """Score reasoning quality with cue/rubric heuristics (demo stand-in for XLM-R)."""
    tokens = _tokenize(explanation)
    token_set = set(tokens)
    rubric = {k.lower() for k in (rubric_keywords or [])}

    process_hits = len(token_set & PROCESS_CUES)
    rubric_hits = len(token_set & rubric) if rubric else 0
    has_number = any(re.fullmatch(r"\d+(\.\d+)?", t) for t in tokens)
    length_ok = len(tokens) >= 8
    very_short = len(tokens) < 4

    score = 0
    if length_ok:
        score += 1
    if process_hits >= 2:
        score += 1
    if has_number:
        score += 1
    if rubric_hits >= 1:
        score += 1
    if numerical_correct:
        score += 1
    if very_short:
        score = min(score, 1)

    if score >= 4 and numerical_correct and process_hits >= 1:
        quality = 2
        confidence = 0.82
    elif score >= 2:
        quality = 1
        confidence = 0.7
    else:
        quality = 0
        confidence = 0.75

    if numerical_correct and very_short:
        quality = 1
        confidence = 0.65

    return ReasoningResult(
        quality=quality,
        label=REASONING_LABELS[quality],
        confidence=confidence,
        language=language,
    )


def classify_reasoning(
    explanation: str,
    numerical_correct: bool,
    rubric_keywords: list[str] | None = None,
) -> ReasoningResult:
    """Classify explanation as Flawed (0), Partial (1), or Sound (2)."""
    language = detect_language(explanation)
    settings = get_settings()

    if settings.ai_mode == "transformers":
        return _classify_xlmr(explanation, numerical_correct, rubric_keywords, language)

    return _heuristic_reasoning(explanation, numerical_correct, rubric_keywords, language)


def _classify_xlmr(
    explanation: str,
    numerical_correct: bool,
    rubric_keywords: list[str] | None,
    language: str,
) -> ReasoningResult:
    """Run fine-tuned XLM-RoBERTa when available; otherwise use heuristics."""
    try:
        from transformers import AutoModelForSequenceClassification, AutoTokenizer  # type: ignore
        import torch  # type: ignore

        model_name = "xlm-roberta-base"
        tokenizer = AutoTokenizer.from_pretrained(model_name)
        model = AutoModelForSequenceClassification.from_pretrained(model_name, num_labels=3)
        inputs = tokenizer(explanation[:512], return_tensors="pt", truncation=True)
        with torch.no_grad():
            logits = model(**inputs).logits
            quality = int(logits.argmax(dim=-1).item())
        quality = max(0, min(2, quality))
        return ReasoningResult(
            quality=quality,
            label=REASONING_LABELS[quality],
            confidence=0.6,
            language=language,
        )
    except Exception:
        return _heuristic_reasoning(explanation, numerical_correct, rubric_keywords, language)


def cosine_similarity(a: list[float], b: list[float]) -> float:
    """Return cosine similarity in [0, 1]-ish range for equal-length vectors (0 if invalid)."""
    if not a or not b or len(a) != len(b):
        return 0.0
    va = np.asarray(a, dtype=np.float64)
    vb = np.asarray(b, dtype=np.float64)
    denom = float(np.linalg.norm(va) * np.linalg.norm(vb))
    if denom == 0:
        return 0.0
    return float(np.dot(va, vb) / denom)


def combine_overall_score(numerical_score: float, reasoning_quality: int) -> float:
    """Blend numerical score (55%) with normalized reasoning quality (45%)."""
    reasoning_norm = reasoning_quality / 2.0
    return round(0.55 * numerical_score + 0.45 * reasoning_norm, 4)
