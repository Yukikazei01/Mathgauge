"""Unit tests for competency banding and recommendation mapping."""

from app.services.competency_engine import (
    classify_competency,
    recommend_for_misconception,
    reasoning_label_to_score,
)


def test_reasoning_label_scores() -> None:
    """Known labels map to 0/1/2; unknown labels default to 0."""
    assert reasoning_label_to_score("Flawed") == 0
    assert reasoning_label_to_score("Partial") == 1
    assert reasoning_label_to_score("Sound") == 2
    assert reasoning_label_to_score(None) == 0


def test_mastered_band() -> None:
    """Mastered requires high numerical accuracy and strong reasoning."""
    assert (
        classify_competency(
            num_correct_rate=0.85,
            avg_reasoning_score=1.6,
            has_recurring_misconceptions=False,
        )
        == "Mastered"
    )


def test_developing_band() -> None:
    """Developing triggers on either numerical or reasoning threshold."""
    assert (
        classify_competency(
            num_correct_rate=0.65,
            avg_reasoning_score=0.5,
            has_recurring_misconceptions=False,
        )
        == "Developing"
    )
    assert (
        classify_competency(
            num_correct_rate=0.4,
            avg_reasoning_score=1.2,
            has_recurring_misconceptions=False,
        )
        == "Developing"
    )


def test_remedial_from_recurring_or_low() -> None:
    """Recurring misconceptions force Remedial; low scores also do."""
    assert (
        classify_competency(
            num_correct_rate=0.9,
            avg_reasoning_score=2.0,
            has_recurring_misconceptions=True,
        )
        == "Remedial"
    )
    assert (
        classify_competency(
            num_correct_rate=0.3,
            avg_reasoning_score=0.4,
            has_recurring_misconceptions=False,
        )
        == "Remedial"
    )


def test_recommendation_mapping() -> None:
    """Known misconception codes return specific pedagogical actions."""
    tip = recommend_for_misconception("FRAC-ADD-DENOMS")
    assert "fraction bars" in tip.lower() or "numerators" in tip.lower()
    assert recommend_for_misconception("UNKNOWN-CODE")
