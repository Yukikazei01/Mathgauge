"""Unit tests for strict/tolerant numerical evaluation."""

from __future__ import annotations

from app.services.numerical import evaluate_numerical


def test_strict_fraction_match():
    """Exact fraction match scores 1.0 under strict mode."""
    result = evaluate_numerical("3/4", "3/4", tolerance_mode="strict")
    assert result.correct is True
    assert result.score == 1.0


def test_tolerant_decimal():
    """0.50 and 0.5 should match under tolerant mode."""
    result = evaluate_numerical("0.50", "0.5", tolerance_mode="tolerant")
    assert result.correct is True


def test_wrong_addition_misread():
    """Adding instead of multiplying should score 0 under strict mode."""
    result = evaluate_numerical("36", "288", tolerance_mode="strict")
    assert result.correct is False
    assert result.score == 0.0


def test_unparseable():
    """Non-numeric learner input should fail parse and score 0."""
    result = evaluate_numerical("walang-numero", "40", tolerance_mode="strict")
    assert result.correct is False
    assert result.parsed_student is None
