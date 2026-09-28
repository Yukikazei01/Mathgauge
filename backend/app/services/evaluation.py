"""Dual-input evaluation orchestration and competency profile updates."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.ai.pipeline import classify_reasoning, combine_overall_score, embed_text
from app.core.errors import AppError
from app.models.entities import AssessmentItem, CompetencyProfile, Learner, Submission
from app.schemas.assessment import SubmissionCreate
from app.services.misconceptions import match_misconceptions
from app.services.numerical import evaluate_numerical

COMPETENCY_BANDS = [
    (0.85, "Proficient"),
    (0.65, "Developing"),
    (0.40, "Emerging"),
    (0.0, "Beginning"),
]


def _band(score: float) -> str:
    """Map an overall score in [0, 1] to a competency band label."""
    for threshold, label in COMPETENCY_BANDS:
        if score >= threshold:
            return label
    return "Beginning"


def _recommendation(level: str, misconceptions: list[dict], topic_name: str) -> str:
    """Compose a short teacher-facing reteach / enrichment recommendation."""
    if level in {"Proficient"}:
        return f"Maintain practice on {topic_name}; introduce enrichment / multi-step items."
    if misconceptions:
        top = misconceptions[0]
        hint = top.get("remediation_hint") or top.get("label", "targeted reteach")
        return f"Priority reteach for {topic_name}: {hint}"
    if level == "Developing":
        return f"Guided practice on {topic_name} with emphasis on written justification (EN/FIL)."
    return f"Re-teach core representations for {topic_name}; use concrete models before symbols."


async def evaluate_submission(session: AsyncSession, payload: SubmissionCreate) -> Submission:
    """Run dual-input diagnosis and persist a scored Submission plus profile update."""
    learner = await session.get(Learner, payload.learner_id)
    if not learner:
        raise AppError(404, "not_found", "Learner not found.", "LEARNER_NOT_FOUND")

    item_result = await session.execute(
        select(AssessmentItem)
        .where(AssessmentItem.id == payload.item_id)
        .options(selectinload(AssessmentItem.topic))
    )
    item = item_result.scalar_one_or_none()
    if not item:
        raise AppError(404, "not_found", "Assessment item not found.", "ITEM_NOT_FOUND")

    if not payload.explanation_text.strip():
        raise AppError(
            422,
            "validation_error",
            "Explanation text is required for dual-input diagnosis.",
            "EXPLANATION_REQUIRED",
        )

    numerical = evaluate_numerical(
        payload.numerical_answer,
        item.expected_answer,
        tolerance_mode=item.tolerance_mode,
    )
    reasoning = classify_reasoning(
        payload.explanation_text,
        numerical_correct=numerical.correct,
        rubric_keywords=list(item.rubric_keywords or []),
    )
    embedding = embed_text(payload.explanation_text)
    hits = await match_misconceptions(
        session,
        payload.explanation_text,
        topic_id=item.topic_id,
        explanation_embedding=embedding,
    )

    # Avoid tagging misconceptions when reasoning is already Sound and answer correct
    if reasoning.quality == 2 and numerical.correct:
        hits = []

    tagged = [
        {
            "code": h.code,
            "label": h.label,
            "similarity": h.similarity,
            "remediation_hint": h.remediation_hint,
        }
        for h in hits
    ]

    overall = combine_overall_score(numerical.score, reasoning.quality)
    notes_parts = [
        f"Numerical ({numerical.mode_used}): {numerical.note}",
        f"Reasoning: {reasoning.label} (confidence {reasoning.confidence:.2f})",
        f"Language: {reasoning.language}",
    ]
    if tagged:
        notes_parts.append(
            "Misconceptions: " + ", ".join(f"{t['label']} ({t['similarity']:.2f})" for t in tagged)
        )
    else:
        notes_parts.append("No misconception tags above similarity threshold.")

    submission = Submission(
        learner_id=learner.id,
        item_id=item.id,
        numerical_answer=payload.numerical_answer.strip(),
        explanation_text=payload.explanation_text.strip(),
        language_detected=reasoning.language,
        numerical_correct=numerical.correct,
        numerical_score=numerical.score,
        reasoning_quality=reasoning.quality,
        reasoning_label=reasoning.label,
        overall_score=overall,
        tagged_misconceptions=tagged,
        diagnostic_notes=" | ".join(notes_parts),
        embedding=embedding,
    )
    session.add(submission)
    await session.flush()

    await update_competency_profile(
        session,
        learner_id=learner.id,
        topic_id=item.topic_id,
        numerical_score=numerical.score,
        reasoning_quality=reasoning.quality,
        overall_score=overall,
        tagged=tagged,
        topic_name=item.topic.name if item.topic else "topic",
    )

    await session.refresh(submission)
    return submission


async def update_competency_profile(
    session: AsyncSession,
    *,
    learner_id: str,
    topic_id: str,
    numerical_score: float,
    reasoning_quality: int,
    overall_score: float,
    tagged: list[dict],
    topic_name: str,
) -> CompetencyProfile:
    """Create or roll average a learner×topic competency profile after each submission."""
    result = await session.execute(
        select(CompetencyProfile).where(
            CompetencyProfile.learner_id == learner_id,
            CompetencyProfile.topic_id == topic_id,
        )
    )
    profile = result.scalar_one_or_none()
    reasoning_norm = reasoning_quality / 2.0

    if profile is None:
        profile = CompetencyProfile(
            learner_id=learner_id,
            topic_id=topic_id,
            attempts=1,
            avg_numerical_score=numerical_score,
            avg_reasoning_score=reasoning_norm,
            avg_overall_score=overall_score,
            common_misconceptions=tagged[:3],
        )
        session.add(profile)
    else:
        n = profile.attempts
        profile.attempts = n + 1
        profile.avg_numerical_score = round((profile.avg_numerical_score * n + numerical_score) / (n + 1), 4)
        profile.avg_reasoning_score = round((profile.avg_reasoning_score * n + reasoning_norm) / (n + 1), 4)
        profile.avg_overall_score = round((profile.avg_overall_score * n + overall_score) / (n + 1), 4)

        # Merge misconception frequency by code
        freq: dict[str, dict] = {
            m["code"]: {**m, "count": m.get("count", 1)}
            for m in (profile.common_misconceptions or [])
            if "code" in m
        }
        for t in tagged:
            code = t["code"]
            if code in freq:
                freq[code]["count"] = freq[code].get("count", 1) + 1
                freq[code]["similarity"] = max(freq[code].get("similarity", 0), t.get("similarity", 0))
            else:
                freq[code] = {**t, "count": 1}
        profile.common_misconceptions = sorted(
            freq.values(), key=lambda m: m.get("count", 0), reverse=True
        )[:5]

    profile.competency_level = _band(profile.avg_overall_score)
    profile.recommendation = _recommendation(
        profile.competency_level, profile.common_misconceptions or [], topic_name
    )
    await session.flush()
    return profile
