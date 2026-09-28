"""Misconception matching via cosine similarity over 768-d embeddings."""

from __future__ import annotations

import re
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.pipeline import cosine_similarity, embed_text
from app.core.config import get_settings
from app.models.entities import Misconception


@dataclass
class MisconceptionHit:
    """A catalog misconception that scored above the similarity threshold."""

    code: str
    label: str
    similarity: float
    remediation_hint: str
    description: str


def _tokens(text: str) -> set[str]:
    """Return a unique token set used for lexical overlap scoring."""
    return set(re.findall(r"[a-zA-ZÀ-ÿ0-9/\.\-]+", text.lower()))


def _lexical_boost(explanation: str, row: Misconception) -> float:
    """Bridge heuristic hashing gaps with phrase/token overlap against catalog examples."""
    exp = _tokens(explanation)
    if not exp:
        return 0.0
    catalog = _tokens(
        " ".join(
            [
                row.label,
                row.description,
                " ".join(str(p) for p in (row.example_phrases or [])),
            ]
        )
    )
    if not catalog:
        return 0.0
    overlap = len(exp & catalog) / max(1, len(catalog))
    # Strong cue phrases often used in Grades 4–6 Taglish explanations
    phrase_hits = 0
    lowered = explanation.lower()
    for phrase in row.example_phrases or []:
        p = str(phrase).lower().strip()
        if len(p) >= 8 and p in lowered:
            phrase_hits += 1
    return min(0.45, overlap * 0.55 + phrase_hits * 0.2)


async def match_misconceptions(
    session: AsyncSession,
    explanation: str,
    topic_id: str | None = None,
    top_k: int = 3,
    explanation_embedding: list[float] | None = None,
) -> list[MisconceptionHit]:
    """Rank topic misconceptions by embedding similarity (plus lexical boost in heuristic mode)."""
    settings = get_settings()
    emb = explanation_embedding or embed_text(explanation)
    # Heuristic embeddings need a softer gate; transformers/SBERT can stay stricter.
    threshold = (
        min(settings.misconception_similarity_threshold, 0.28)
        if settings.ai_mode == "heuristic"
        else settings.misconception_similarity_threshold
    )

    stmt = select(Misconception)
    if topic_id:
        stmt = stmt.where(Misconception.topic_id == topic_id)
    result = await session.execute(stmt)
    rows = result.scalars().all()

    hits: list[MisconceptionHit] = []
    for row in rows:
        if not row.embedding:
            continue
        sim = cosine_similarity(emb, list(row.embedding))
        if settings.ai_mode == "heuristic":
            sim = min(1.0, sim + _lexical_boost(explanation, row))
        if sim >= threshold:
            hits.append(
                MisconceptionHit(
                    code=row.code,
                    label=row.label,
                    similarity=round(sim, 4),
                    remediation_hint=row.remediation_hint,
                    description=row.description,
                )
            )

    hits.sort(key=lambda h: h.similarity, reverse=True)
    return hits[:top_k]


def ensure_misconception_embedding(text_blob: str) -> list[float]:
    """Build a 768-d embedding for a misconception catalog entry at seed time."""
    return embed_text(text_blob)
