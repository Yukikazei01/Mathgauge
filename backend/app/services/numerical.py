"""Strict / tolerant numerical answer evaluation for Grades 4–6 items."""

from __future__ import annotations

import math
import re
from dataclasses import dataclass
from fractions import Fraction

from app.core.config import get_settings


@dataclass
class NumericalResult:
    """Outcome of comparing a learner's numerical answer to the expected value."""

    correct: bool
    score: float
    parsed_student: float | None
    parsed_expected: float | None
    mode_used: str
    note: str


def _normalize_raw(value: str) -> str:
    """Clean raw answer text (trim, lower, strip commas/spaces, normalize operators)."""
    text = value.strip().lower().replace(",", "")
    text = text.replace("×", "*").replace("÷", "/")
    text = re.sub(r"\s+", "", text)
    return text


def parse_number(value: str) -> float | None:
    """Parse integers, decimals, fractions, and mixed numbers into a float, or None."""
    text = _normalize_raw(value)
    if not text:
        return None

    # Mixed number: 1 1/2 or 1-1/2
    mixed = re.fullmatch(r"(-?\d+)[-\s]?(\d+)/(\d+)", _normalize_raw(value).replace(" ", ""))
    if mixed:
        whole, num, den = map(int, mixed.groups())
        if den == 0:
            return None
        sign = -1 if whole < 0 else 1
        return sign * (abs(whole) + num / den)

    if "/" in text and re.fullmatch(r"-?\d+/\d+", text):
        try:
            return float(Fraction(text))
        except (ZeroDivisionError, ValueError):
            return None

    # Strip trailing units like "cm", "pcs"
    text = re.sub(r"[a-z%]+$", "", text)
    try:
        return float(text)
    except ValueError:
        return None


def evaluate_numerical(
    student_answer: str,
    expected_answer: str,
    tolerance_mode: str = "tolerant",
) -> NumericalResult:
    """Score a learner numerical answer using strict equality or relative/absolute tolerance."""
    settings = get_settings()
    expected = parse_number(expected_answer)
    student = parse_number(student_answer)

    if expected is None:
        return NumericalResult(
            correct=False,
            score=0.0,
            parsed_student=student,
            parsed_expected=None,
            mode_used=tolerance_mode,
            note="Could not parse expected answer configuration.",
        )

    if student is None:
        return NumericalResult(
            correct=False,
            score=0.0,
            parsed_student=None,
            parsed_expected=expected,
            mode_used=tolerance_mode,
            note="Could not parse the learner's numerical answer.",
        )

    if tolerance_mode == "strict":
        correct = math.isclose(student, expected, rel_tol=0.0, abs_tol=1e-9) or (
            float(student).is_integer()
            and float(expected).is_integer()
            and int(student) == int(expected)
        )
        return NumericalResult(
            correct=correct,
            score=1.0 if correct else 0.0,
            parsed_student=student,
            parsed_expected=expected,
            mode_used="strict",
            note="Exact match required." if not correct else "Exact match.",
        )

    # Tolerant: absolute + relative tolerance
    correct = math.isclose(
        student,
        expected,
        rel_tol=settings.numerical_relative_tolerance,
        abs_tol=settings.numerical_absolute_tolerance,
    )
    if correct:
        score = 1.0
        note = "Within tolerant numerical range."
    else:
        # Partial credit for near misses within 10%
        if expected != 0:
            rel_err = abs(student - expected) / abs(expected)
            score = max(0.0, 1.0 - rel_err) if rel_err <= 0.1 else 0.0
        else:
            score = 0.0
        note = "Outside tolerant range." if score == 0 else "Near miss — partial numerical credit."

    return NumericalResult(
        correct=correct,
        score=round(score, 4),
        parsed_student=student,
        parsed_expected=expected,
        mode_used="tolerant",
        note=note,
    )
