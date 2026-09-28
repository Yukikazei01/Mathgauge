"""Unit tests for the AI engine (heuristic mode)."""

from app.services.ai_engine import ReasoningClassifier, get_misconception_matcher


def test_reasoning_classifier_singleton() -> None:
    """ReasoningClassifier must return one shared instance."""
    a = ReasoningClassifier()
    b = ReasoningClassifier()
    assert a is b


def test_reasoning_predict_labels() -> None:
    """Classifier returns Flawed/Partial/Sound labels with scores in {0,1,2}."""
    clf = ReasoningClassifier()
    flawed = clf.predict("idk")
    assert flawed.score in {0, 1, 2}
    assert flawed.label in {"Flawed", "Partial", "Sound"}

    soundish = clf.predict(
        "First I found a common denominator because the fractions were unlike, "
        "then I added the numerators and simplified the answer."
    )
    assert soundish.score >= 1


def test_embed_dim() -> None:
    """SBERT/heuristic embeddings must be 768-dimensional and unit-ish."""
    matcher = get_misconception_matcher()
    vec = matcher.embed("I added the numerators and the denominators separately.")
    assert len(vec) == 768
    assert abs(sum(x * x for x in vec) - 1.0) < 1e-6
