"""Unit tests for English explanation validation."""

from app.services.language import validate_english_explanation


def test_english_ok() -> None:
    """A clear English explanation should pass validation."""
    assert validate_english_explanation("I added the numerators because the denominators match.") is None


def test_empty_rejected() -> None:
    """Blank explanations must be rejected."""
    assert validate_english_explanation("   ") is not None


def test_filipino_rejected() -> None:
    """Filipino-heavy text should be rejected in the English-only phase."""
    msg = validate_english_explanation("Idinagdag ko ang numerator dahil magkapareho ang denominator.")
    assert msg is not None
