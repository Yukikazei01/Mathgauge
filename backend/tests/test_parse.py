import pytest

from app.ai.pipeline import classify_reasoning, combine_overall_score, embed_text
from app.services.numerical import evaluate_numerical, parse_number


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("3/4", 0.75),
        ("0.5", 0.5),
        ("288", 288.0),
        ("1 1/2", 1.5),
    ],
)
def test_parse_number(raw: str, expected: float):
    assert parse_number(raw) == pytest.approx(expected)


def test_overall_blend():
    assert combine_overall_score(1.0, 2) == pytest.approx(1.0)
    assert combine_overall_score(0.0, 0) == pytest.approx(0.0)
