"""Unit tests for the AI pipeline (embeddings, language, reasoning labels)."""

import pytest

from app.ai.pipeline import classify_reasoning, cosine_similarity, embed_text


def test_embed_dim_and_norm():
    """Embeddings must be 768-d and unit-normalized."""
    vec = embed_text("idinagdag ko yung numerator at denominator")
    assert len(vec) == 768
    assert abs(sum(x * x for x in vec) - 1.0) < 1e-6


def test_similar_misconception_phrases():
    """Identical text has cosine 1; different text is not identical."""
    a = embed_text("I added the tops and bottoms of the fractions")
    b = embed_text("I added the tops and bottoms of the fractions")
    c = embed_text("idinagdag ko yung numerator at denominator")
    assert cosine_similarity(a, b) == pytest.approx(1.0)
    assert cosine_similarity(a, c) < 1.0


def test_reasoning_sound_taglish():
    """A step-by-step Taglish explanation with a correct answer should score Partial+."""
    result = classify_reasoning(
        "Una, dahil magkapareho ang denominator, idinagdag ko ang 1 at 2 kaya 3/4.",
        numerical_correct=True,
        rubric_keywords=["denominator", "dagdag", "3/4"],
    )
    assert result.quality >= 1
    assert result.language in {"fil", "taglish", "en"}


def test_reasoning_flawed_short():
    """Very short non-explanations should be classified Flawed."""
    result = classify_reasoning("guess", numerical_correct=False)
    assert result.quality == 0
