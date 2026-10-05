"""Evaluation hooks for MathGauge: numerical verification and NLP reasoning models.

Includes:
- Robust numerical parsing with fraction, decimal, and unit stripping support.
- Modular SBERT semantic similarity hook (Sentence-Transformers with heuristic fallback).
- Modular XLM-RoBERTa reasoning quality / misconception classifier hook (with heuristic fallback).
"""

from __future__ import annotations

import logging
import math
import re
from dataclasses import dataclass
from fractions import Fraction
from typing import Any, Tuple

logger = logging.getLogger(__name__)

# Standard reasoning quality levels
REASONING_LABELS = {
    0: "Flawed",
    1: "Partial",
    2: "Sound",
}


@dataclass(frozen=True)
class NumericalResult:
    """Result of numerical answer evaluation."""
    is_correct: bool
    student_value: float | None
    expected_value: float | None
    cleaned_input: str
    message: str


@dataclass(frozen=True)
class ReasoningResult:
    """Result of NLP reasoning evaluation."""
    score: float  # Normalized score in [0.0, 1.0] or discrete [0, 1, 2]
    quality_label: str  # "Flawed" | "Partial" | "Sound"
    similarity_score: float  # Cosine similarity against expected reasoning [0.0, 1.0]
    is_valid_reasoning: bool  # True if score >= threshold (e.g. >= 0.50 or Partial/Sound)
    feedback: str


def clean_numerical_string(raw: str) -> str:
    """Clean and normalize numerical inputs.
    
    Handles:
    - Commas and spaces: '1,000' -> '1000'
    - Math operator symbols: '×' -> '*', '÷' -> '/'
    - Trailing currency and units: 'pesos', 'PHP', 'cm', 'm', 'm^2', 'sq m', '%', 'degrees', etc.
    """
    if not raw:
        return ""
    text = raw.strip()
    
    # Remove currency prefixes like Php, P, $
    text = re.sub(r"^(?:php|pesos?|p|\$)\s*", "", text, flags=re.IGNORECASE)
    
    # Normalize common operators
    text = text.replace("×", "*").replace("÷", "/")
    
    # Strip common units and unit suffixes (e.g., cm, m, meters, pesos, %, degrees, etc.)
    # Examples: '26 cm', '40 sq m', '45 pesos', '90 degrees', '3500 mL', '44 m^2'
    unit_pattern = r"\s*(?:pesos?|cents?|centimeters?|cm\^?2?|cm\^?3?|meters?|m\^?2?|m\^?3?|sq\s*m|square\s*meters?|degrees?|deg|°|grams?|g|kilograms?|kg|liters?|l|milliliters?|ml|pieces?|pencils?|markers?|boys?|girls?|apples?|crayons?|hours?|hrs?|km/h|kmh|km|%)\b"
    text = re.sub(unit_pattern, "", text, flags=re.IGNORECASE)
    
    # Remove remaining spaces except inside mixed numbers '1 1/2'
    text = text.strip().replace(",", "")
    return text


def parse_numerical_value(raw: str) -> float | None:
    """Parse integers, decimals, proper/improper fractions, and mixed numbers into a float."""
    cleaned = clean_numerical_string(raw)
    if not cleaned:
        return None

    # 1. Mixed numbers: e.g. "1 1/2" or "3 3/4" or "1-1/2"
    mixed_match = re.fullmatch(r"(-?\d+)\s+(\d+)\s*/\s*(\d+)", cleaned) or re.fullmatch(
        r"(-?\d+)-(\d+)/(\d+)", cleaned.replace(" ", "")
    )
    if mixed_match:
        whole, num, den = int(mixed_match.group(1)), int(mixed_match.group(2)), int(mixed_match.group(3))
        if den == 0:
            return None
        sign = -1 if whole < 0 else 1
        return float(sign * (abs(whole) + Fraction(num, den)))

    # 2. Fractions: e.g. "3/4", "15/4", "-2/3"
    frac_text = re.sub(r"\s+", "", cleaned)
    if re.fullmatch(r"-?\d+\s*/\s*\d+", frac_text):
        try:
            return float(Fraction(frac_text))
        except (ZeroDivisionError, ValueError):
            return None

    # 3. Decimals and scientific notation: e.g. "0.75", "288", "1e3"
    try:
        return float(frac_text)
    except ValueError:
        pass

    # 4. Fallback: extract the first valid floating-point or fraction match from text
    match = re.search(r"-?\d+(?:\.\d+)?(?:/-?\d+)?", frac_text)
    if match:
        token = match.group(0)
        if "/" in token:
            try:
                return float(Fraction(token))
            except (ZeroDivisionError, ValueError):
                return None
        try:
            return float(token)
        except ValueError:
            return None

    return None


def evaluate_numerical_answer(
    student_answer: str,
    expected_answer: str,
    tolerance: float = 0.01,
) -> NumericalResult:
    """Compare student numerical answer to the expected answer key with tolerance."""
    cleaned = clean_numerical_string(student_answer)
    student_val = parse_numerical_value(student_answer)
    expected_val = parse_numerical_value(expected_answer)

    if expected_val is None:
        return NumericalResult(
            is_correct=False,
            student_value=student_val,
            expected_value=None,
            cleaned_input=cleaned,
            message="Error: Could not parse canonical answer key.",
        )

    if student_val is None:
        return NumericalResult(
            is_correct=False,
            student_value=None,
            expected_value=expected_val,
            cleaned_input=cleaned,
            message="Could not parse numerical value from input. Please enter a valid number or fraction.",
        )

    # Check match within tolerance
    is_close = math.isclose(student_val, expected_val, abs_tol=tolerance, rel_tol=1e-5)
    if is_close:
        msg = f"Correct! Parsed as {student_val:g} matching expected key {expected_val:g}."
    else:
        msg = f"Incorrect. Your answer evaluated to {student_val:g}, expected {expected_val:g}."

    return NumericalResult(
        is_correct=is_close,
        student_value=student_val,
        expected_value=expected_val,
        cleaned_input=cleaned,
        message=msg,
    )


# -----------------------------------------------------------------------------
# SBERT & XLM-RoBERTa NLP Model Stubs
# -----------------------------------------------------------------------------

class SBERTModelStub:
    """Modular stub for Sentence-BERT (SBERT) semantic similarity evaluation.
    
    Computes semantic similarity between the student's written reasoning
    and the question's expected_reasoning.
    Can load `sentence-transformers` when available, or seamlessly fall back
    to token-overlap cosine similarity.
    """

    def __init__(self, model_name: str = "all-MiniLM-L6-v2") -> None:
        self.model_name = model_name
        self.model = None
        self._load_model()

    def _load_model(self) -> None:
        """Attempt to load SentenceTransformer if installed and weights available."""
        try:
            from sentence_transformers import SentenceTransformer  # type: ignore
            self.model = SentenceTransformer(self.model_name)
            logger.info("Loaded SBERT model: %s", self.model_name)
        except Exception:
            # Fall back to lightweight semantic heuristics
            self.model = None

    def compute_similarity(self, student_text: str, expected_text: str) -> float:
        """Return cosine similarity between student and expected reasoning in range [0.0, 1.0]."""
        st_clean = student_text.strip()
        exp_clean = expected_text.strip()
        if not st_clean or not exp_clean:
            return 0.0

        if self.model is not None:
            try:
                embeddings = self.model.encode([st_clean, exp_clean], normalize_embeddings=True)
                # Cosine similarity of normalized vectors is dot product
                sim = float((embeddings[0] * embeddings[1]).sum())
                return max(0.0, min(1.0, (sim + 1.0) / 2.0))
            except Exception as e:
                logger.warning("SBERT inference failed: %s; using heuristic fallback.", e)

        # Heuristic fallback: Bag-of-words / math concept overlap
        return self._heuristic_similarity(st_clean, exp_clean)

    def _heuristic_similarity(self, text1: str, text2: str) -> float:
        """Lightweight token cosine similarity with mathematical term weighting."""
        tokens1 = set(re.findall(r"[a-zA-Z0-9/\.\^]+", text1.lower()))
        tokens2 = set(re.findall(r"[a-zA-Z0-9/\.\^]+", text2.lower()))
        if not tokens1 or not tokens2:
            return 0.0

        intersection = tokens1 & tokens2
        # Jaccard / Cosine approximation
        sim = len(intersection) / (math.sqrt(len(tokens1)) * math.sqrt(len(tokens2)))
        return round(min(1.0, sim), 4)


class XLMRobertaClassifierStub:
    """Modular stub for XLM-RoBERTa reasoning quality / misconception classifier.
    
    Classifies student explanations into:
    - 0: Flawed (misconception present, incoherent, or missing step)
    - 1: Partial (partially sound, incomplete justification)
    - 2: Sound (mathematically rigorous, clear justification)
    """

    def __init__(self, model_name: str = "xlm-roberta-base") -> None:
        self.model_name = model_name
        self.model = None
        self.tokenizer = None
        self._load_model()

    def _load_model(self) -> None:
        """Attempt to load transformer checkpoint if available."""
        try:
            from transformers import AutoModelForSequenceClassification, AutoTokenizer  # type: ignore
            self.tokenizer = AutoTokenizer.from_pretrained(self.model_name)
            self.model = AutoModelForSequenceClassification.from_pretrained(self.model_name, num_labels=3)
            self.model.eval()
            logger.info("Loaded XLM-RoBERTa model: %s", self.model_name)
        except Exception:
            self.model = None
            self.tokenizer = None

    def classify_reasoning(self, student_text: str, expected_text: str) -> Tuple[int, str, float]:
        """Classify reasoning quality.
        
        Returns:
            Tuple of (score_tier [0, 1, 2], label ['Flawed', 'Partial', 'Sound'], confidence [0.0, 1.0])
        """
        text = student_text.strip()
        if not text:
            return 0, REASONING_LABELS[0], 1.0

        if self.model is not None and self.tokenizer is not None:
            try:
                import torch  # type: ignore
                inputs = self.tokenizer(
                    text,
                    expected_text,
                    return_tensors="pt",
                    truncation=True,
                    max_length=256,
                    padding=True,
                )
                with torch.no_grad():
                    logits = self.model(**inputs).logits
                    probs = torch.softmax(logits, dim=-1)[0]
                    score = int(torch.argmax(probs).item())
                    conf = float(probs[score].item())
                return score, REASONING_LABELS.get(score, "Partial"), conf
            except Exception as e:
                logger.warning("XLM-RoBERTa inference failed: %s; using heuristic fallback.", e)

        # Robust heuristic rule engine when offline or PyTorch weights unmounted
        return self._heuristic_reasoning_check(text, expected_text)

    def _heuristic_reasoning_check(self, text: str, expected: str) -> Tuple[int, str, float]:
        """Rule-based reasoning quality evaluator."""
        words = re.findall(r"[a-zA-Z0-9/\.\-]+", text.lower())
        word_count = len(words)

        # Mathematical and logical reasoning markers
        logical_cues = {
            "because", "since", "so", "therefore", "first", "then", "finally",
            "multiply", "multiplied", "divide", "divided", "add", "added", "subtract",
            "subtracted", "common", "denominator", "numerator", "formula", "area",
            "perimeter", "sum", "product", "reciprocal", "equals", "equal", "times",
            "percent", "ratio", "cross", "simplify", "simplified"
        }
        
        matched_cues = len(set(words) & logical_cues)
        has_numbers = any(re.search(r"\d", w) for w in words)
        
        # Check presence of numbers from expected reasoning
        expected_nums = set(re.findall(r"\b\d+(?:\.\d+)?\b", expected))
        student_nums = set(re.findall(r"\b\d+(?:\.\d+)?\b", text))
        shared_nums = len(expected_nums & student_nums)

        # Scoring heuristics
        if word_count < 4:
            return 0, "Flawed", 0.85
        
        if (word_count >= 10 and matched_cues >= 2 and (has_numbers or shared_nums >= 1)) or (shared_nums >= 2 and matched_cues >= 1):
            return 2, "Sound", 0.85
        elif word_count >= 6 and (matched_cues >= 1 or has_numbers):
            return 1, "Partial", 0.70
        else:
            return 0, "Flawed", 0.75


# Global instances of evaluation stubs
_SBERT_STUB = SBERTModelStub()
_ROBERTA_STUB = XLMRobertaClassifierStub()


def evaluate_student_reasoning(
    student_explanation: str,
    expected_reasoning: str,
    similarity_weight: float = 0.4,
    classifier_weight: float = 0.6,
) -> ReasoningResult:
    """Comprehensive evaluation hook combining SBERT semantic similarity & XLM-RoBERTa classifier.
    
    Produces a composite reasoning score in [0.0, 1.0], categorical quality label, and feedback.
    """
    cleaned_exp = student_explanation.strip()
    if not cleaned_exp:
        return ReasoningResult(
            score=0.0,
            quality_label="Flawed",
            similarity_score=0.0,
            is_valid_reasoning=False,
            feedback="No explanation provided. Please write out your steps or mathematical reasoning.",
        )

    # 1. SBERT Semantic Similarity against expected reasoning
    sim_score = _SBERT_STUB.compute_similarity(cleaned_exp, expected_reasoning)

    # 2. XLM-RoBERTa Reasoning Quality Classifier (0: Flawed, 1: Partial, 2: Sound)
    class_score, class_label, conf = _ROBERTA_STUB.classify_reasoning(cleaned_exp, expected_reasoning)

    # Normalized classifier score in [0.0, 1.0]
    norm_class_score = class_score / 2.0

    # Composite weighted score
    composite_score = round(similarity_weight * sim_score + classifier_weight * norm_class_score, 4)

    # Valid reasoning threshold: requires at least partial reasoning or reasonable semantic alignment
    is_valid = (class_score >= 1 and sim_score >= 0.25) or (class_score == 2) or (composite_score >= 0.50)

    # Formulate actionable automated feedback
    if class_label == "Sound" and sim_score >= 0.50:
        feedback = "Excellent reasoning! Clear mathematical justification that aligns with canonical steps."
    elif class_label == "Sound":
        feedback = "Good reasoning structure and logical connectors; check if all intermediate calculations match."
    elif class_label == "Partial":
        feedback = "Partially sound reasoning. You noted the right approach, but consider detailing intermediate steps or formulas."
    else:
        feedback = "Reasoning seems incomplete or has missing conceptual steps. Be sure to explain how you obtained your numbers."

    return ReasoningResult(
        score=composite_score,
        quality_label=class_label,
        similarity_score=round(sim_score, 4),
        is_valid_reasoning=is_valid,
        feedback=feedback,
    )

from dataclasses import dataclass

@dataclass(frozen=True)
class NumericalEvalResult:
    is_correct: bool
    student_value: float | None
    expected_value: float | None
    note: str

def evaluate_numerical(student_numerical: str, expected_numerical: str, tolerance: float = 0.01) -> NumericalEvalResult:
    res = evaluate_numerical_answer(student_numerical, expected_numerical, tolerance=tolerance)
    return NumericalEvalResult(
        is_correct=res.is_correct,
        student_value=res.student_value,
        expected_value=res.expected_value,
        note=res.message,
    )

def evaluate_reasoning_quality(explanation: str, expected_reasoning: str = "") -> float:
    res = evaluate_student_reasoning(explanation, expected_reasoning)
    return res.score * 2.0

def reasoning_quality_to_score(quality: str) -> float:
    q = (quality or "").strip().lower()
    if q in {"sound", "correct", "high"}:
        return 2.0
    elif q in {"unclear", "partial", "medium"}:
        return 1.0
    return 0.0
