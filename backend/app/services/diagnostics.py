"""Diagnostic summaries for teachers."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.errors import AppError
from app.models.entities import CompetencyProfile, Learner
from app.schemas.assessment import CompetencyProfileOut, DiagnosticRecommendationOut, TopicOut


async def build_learner_diagnostic(session: AsyncSession, learner_id: str) -> DiagnosticRecommendationOut:
    learner = await session.get(Learner, learner_id)
    if not learner:
        raise AppError(404, "not_found", "Learner not found.", "LEARNER_NOT_FOUND")

    result = await session.execute(
        select(CompetencyProfile)
        .where(CompetencyProfile.learner_id == learner_id)
        .options(selectinload(CompetencyProfile.topic))
        .order_by(CompetencyProfile.avg_overall_score.asc())
    )
    profiles = result.scalars().all()

    profile_out: list[CompetencyProfileOut] = []
    priority: list[str] = []
    weak_bits: list[str] = []

    for p in profiles:
        topic_out = TopicOut.model_validate(p.topic) if p.topic else None
        profile_out.append(
            CompetencyProfileOut(
                id=p.id,
                learner_id=p.learner_id,
                topic_id=p.topic_id,
                attempts=p.attempts,
                avg_numerical_score=p.avg_numerical_score,
                avg_reasoning_score=p.avg_reasoning_score,
                avg_overall_score=p.avg_overall_score,
                competency_level=p.competency_level,
                common_misconceptions=p.common_misconceptions or [],
                recommendation=p.recommendation,
                topic=topic_out,
                updated_at=p.updated_at,
            )
        )
        if p.competency_level in {"Beginning", "Emerging"} and topic_out:
            priority.append(topic_out.name)
            weak_bits.append(f"{topic_out.name} ({p.competency_level})")

    if not profiles:
        summary = (
            f"{learner.display_name} has no scored submissions yet. "
            "Assign a dual-input item (numerical + explanation) to begin diagnosis."
        )
    elif priority:
        summary = (
            f"{learner.display_name} (Grade {learner.grade_level}) needs priority support in "
            + ", ".join(priority)
            + ". Review tagged misconceptions and remediation hints before the next formative check."
        )
    else:
        summary = (
            f"{learner.display_name} shows developing-to-proficient topic profiles. "
            "Continue spaced practice and require written justifications to sustain reasoning quality."
        )

    return DiagnosticRecommendationOut(
        learner_id=learner.id,
        learner_name=learner.display_name,
        grade_level=learner.grade_level,
        profiles=profile_out,
        priority_topics=priority,
        teacher_summary=summary,
    )
