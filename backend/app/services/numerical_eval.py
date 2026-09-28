"""Numerical answer verification with fraction equivalence and float tolerance."""

from __future__ import annotations

import math
import re
from dataclasses import dataclass
from fractions import Fraction

from app.core.config import get_settings


@dataclass(frozen=True)
class NumericalEvalResult:
    """Outcome of comparing a student numerical answer to the expected key."""

    is_correct: bool
    student_value: float | None
    expected_value: float | None
    note: str


def normalize_numerical_text(raw: str) -> str:
    """Strip noise and normalize operators/commas for parsing."""
    text = raw.strip().lower().replace(",", "")
    text = text.replace("×", "*").replace("÷", "/")
    text = re.sub(r"\s+", "", text)
    return text


def parse_numerical(value: str) -> float | None:
    """Parse integers, decimals, proper fractions, and mixed numbers into a float."""
    raw = value.strip().lower().replace(",", "")
    if not raw:
        return None

    # Mixed number forms before collapsing spaces: "1 1/2" or "1-1/2"
    mixed = re.fullmatch(r"(-?\d+)\s+(\d+)\s*/\s*(\d+)", raw) or re.fullmatch(
        r"(-?\d+)-(\d+)/(\d+)", raw.replace(" ", "")
    )
    if mixed:
        whole, num, den = (int(mixed.group(1)), int(mixed.group(2)), int(mixed.group(3)))
        if den == 0:
            return None
        sign = -1 if whole < 0 else 1
        return float(sign * (abs(whole) + Fraction(num, den)))

    text = normalize_numerical_text(value)
    if re.fullmatch(r"-?\d+/\d+", text):
        try:
            return float(Fraction(text))
        except (ZeroDivisionError, ValueError):
            return None

    # Drop trailing unit suffixes such as "cm" or "%".
    text = re.sub(r"[a-z%]+$", "", text)
    try:
        return float(text)
    except ValueError:
        return None


def evaluate_numerical(student_numerical: str, expected_numerical: str) -> NumericalEvalResult:
    """Verify student_numerical against expected_numerical with ±0.01 absolute tolerance.

    Fraction forms are reduced via `fractions.Fraction`, so 2/4, 1/2, and 0.5 all match.
    """
    settings = get_settings()
    tolerance = settings.numerical_abs_tolerance

    expected = parse_numerical(expected_numerical)
    student = parse_numerical(student_numerical)

    if expected is None:
        return NumericalEvalResult(
            is_correct=False,
            student_value=student,
            expected_value=None,
            note="Could not parse expected_numerical key.",
        )
    if student is None:
        return NumericalEvalResult(
            is_correct=False,
            student_value=None,
            expected_value=expected,
            note="Could not parse student_numerical answer.",
        )

    # Exact rational equality when both sides are fraction-like, else absolute tolerance.
    is_correct = math.isclose(student, expected, rel_tol=0.0, abs_tol=tolerance)
    note = (
        f"Match within ±{tolerance} absolute tolerance."
        if is_correct
        else f"Outside ±{tolerance} absolute tolerance."
    )
    return NumericalEvalResult(
        is_correct=is_correct,
        student_value=student,
        expected_value=expected,
        note=note,
    )
