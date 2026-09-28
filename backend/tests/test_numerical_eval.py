"""Unit tests for the numerical verification engine."""

from app.services.numerical_eval import evaluate_numerical, parse_numerical


def test_fraction_equivalence() -> None:
    """2/4, 1/2, and 0.5 should all parse / match equivalently."""
    assert parse_numerical("2/4") == 0.5
    assert parse_numerical("1/2") == 0.5
    assert parse_numerical("0.5") == 0.5
    assert evaluate_numerical("2/4", "1/2").is_correct is True
    assert evaluate_numerical("0.5", "1/2").is_correct is True


def test_absolute_tolerance() -> None:
    """Values within ±0.01 absolute tolerance should pass."""
    assert evaluate_numerical("0.505", "0.5").is_correct is True
    assert evaluate_numerical("0.52", "0.5").is_correct is False


def test_integer_and_mixed() -> None:
    """Whole numbers and mixed numbers should parse correctly."""
    assert evaluate_numerical("288", "288").is_correct is True
    assert parse_numerical("1 1/2") == 1.5
    assert evaluate_numerical("1.5", "1 1/2").is_correct is True
