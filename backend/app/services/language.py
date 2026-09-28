"""Lightweight English-text checks for the current NLP evaluation phase."""

from __future__ import annotations

import re


# Common Filipino function words that indicate non-English explanations.
_NON_ENGLISH_CUES = {
    "ang",
    "ng",
    "mga",
    "sa",
    "ay",
    "ko",
    "mo",
    "niya",
    "namin",
    "dahil",
    "kasi",
    "kaya",
    "para",
    "ito",
    "yan",
    "yung",
    "ung",
    "po",
    "opo",
    "hindi",
    "oo",
    "idinagdag",
    "ibinawas",
    "una",
    "pangalawa",
}


def tokenize_words(text: str) -> list[str]:
    """Split text into lowercase alphabetic word tokens."""
    return re.findall(r"[a-zA-Z]+", text.lower())


def validate_english_explanation(explanation: str) -> str | None:
    """Return an error message if explanation is missing or appears non-English; else None."""
    cleaned = explanation.strip()
    if not cleaned:
        return "Explanation text is required and must be written in English."

    tokens = tokenize_words(cleaned)
    if not tokens:
        return "Explanation must include English words describing your reasoning."

    non_english_hits = sum(1 for tok in tokens if tok in _NON_ENGLISH_CUES)
    # Flag when Filipino cues dominate short explanations.
    if non_english_hits >= 2 and non_english_hits >= max(1, len(tokens) // 3):
        return (
            "Explanations must be in English for the current evaluation phase. "
            "Please rewrite your reasoning in English."
        )
    return None
