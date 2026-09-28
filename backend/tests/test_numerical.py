from __future__ import annotations

from app.services.numerical import evaluate_numerical


def test_strict_fraction_match():
    result = evaluate_numerical("3/4", "3/4", tolerance_mode="strict")
    assert result.correct is True
    assert result.score == 1.0


def test_tolerant_decimal():
    result = evaluate_numerical("0.50", "0.5", tolerance_mode="tolerant")
    assert result.correct is True


def test_wrong_addition_misread():
    result = evaluate_numerical("36", "288", tolerance_mode="strict")
    assert result.correct is False
    assert result.score == 0.0


def test_unparseable():
    result = evaluate_numerical("walang-numero", "40", tolerance_mode="strict")
    assert result.correct is False
    assert result.parsed_student is None
