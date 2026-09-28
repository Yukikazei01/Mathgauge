"""HTTP routes for health, curriculum, learners, submissions, and diagnostics."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy import select as sa_select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.session import get_db
from app.models.entities import AssessmentItem, CompetencyProfile, Learner, Submission, Topic
from app.schemas.assessment import (
    AssessmentItemOut,
    AssessmentItemPublic,
    CompetencyProfileOut,
    DiagnosticRecommendationOut,
    HealthOut,
    LearnerCreate,
    LearnerOut,
    SubmissionCreate,
    SubmissionDetailOut,
    SubmissionOut,
    TopicOut,
)
from app.services.diagnostics import build_learner_diagnostic
from app.services.evaluation import evaluate_submission

router = APIRouter()


@router.get("/health", response_model=HealthOut)
async def health() -> HealthOut:
    """Return service status plus active AI mode and database backend."""
    settings = get_settings()
    db_kind = "postgresql+pgvector" if settings.is_postgres else "sqlite-demo"
    return HealthOut(
        status="ok",
        app=settings.app_name,
        version=settings.app_version,
        ai_mode=settings.ai_mode,
        database=db_kind,
    )


@router.get("/topics", response_model=list[TopicOut])
async def list_topics(db: AsyncSession = Depends(get_db)) -> list[Topic]:
    """List curriculum topics ordered by grade then name."""
    result = await db.execute(select(Topic).order_by(Topic.grade_level, Topic.name))
    return list(result.scalars().all())


@router.get("/items", response_model=list[AssessmentItemPublic])
async def list_items(db: AsyncSession = Depends(get_db)) -> list[AssessmentItemPublic]:
    """List assessment items without exposing expected answers."""
    result = await db.execute(
        select(AssessmentItem).options(selectinload(AssessmentItem.topic)).order_by(AssessmentItem.difficulty)
    )
    items = result.scalars().all()
    return [
        AssessmentItemPublic(
            id=i.id,
            topic_id=i.topic_id,
            prompt_en=i.prompt_en,
            prompt_fil=i.prompt_fil,
            answer_type=i.answer_type,
            difficulty=i.difficulty,
            topic_name=i.topic.name if i.topic else None,
            topic_code=i.topic.code if i.topic else None,
        )
        for i in items
    ]


@router.get("/items/{item_id}", response_model=AssessmentItemPublic)
async def get_item(item_id: str, db: AsyncSession = Depends(get_db)) -> AssessmentItemPublic:
    """Fetch one public assessment item by id (404 if missing)."""
    result = await db.execute(
        select(AssessmentItem).where(AssessmentItem.id == item_id).options(selectinload(AssessmentItem.topic))
    )
    item = result.scalar_one_or_none()
    if not item:
        raise AppError(404, "not_found", "Assessment item not found.", "ITEM_NOT_FOUND")
    return AssessmentItemPublic(
        id=item.id,
        topic_id=item.topic_id,
        prompt_en=item.prompt_en,
        prompt_fil=item.prompt_fil,
        answer_type=item.answer_type,
        difficulty=item.difficulty,
        topic_name=item.topic.name if item.topic else None,
        topic_code=item.topic.code if item.topic else None,
    )


@router.get("/learners", response_model=list[LearnerOut])
async def list_learners(db: AsyncSession = Depends(get_db)) -> list[Learner]:
    """List demo / registered learners alphabetically."""
    result = await db.execute(select(Learner).order_by(Learner.display_name))
    return list(result.scalars().all())


@router.post("/learners", response_model=LearnerOut, status_code=201)
async def create_learner(payload: LearnerCreate, db: AsyncSession = Depends(get_db)) -> Learner:
    """Register a new learner (Grades 4–6) for assessment."""
    learner = Learner(**payload.model_dump())
    db.add(learner)
    await db.flush()
    await db.refresh(learner)
    return learner


@router.post("/submissions", response_model=SubmissionOut, status_code=201)
async def create_submission(payload: SubmissionCreate, db: AsyncSession = Depends(get_db)) -> Submission:
    """Accept dual-input (numerical + explanation) and return the diagnostic result."""
    return await evaluate_submission(db, payload)


@router.get("/submissions", response_model=list[SubmissionOut])
async def list_submissions(
    learner_id: str | None = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
) -> list[Submission]:
    """List recent submissions, optionally filtered by learner."""
    stmt = select(Submission).order_by(Submission.created_at.desc()).limit(min(limit, 200))
    if learner_id:
        stmt = stmt.where(Submission.learner_id == learner_id)
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/submissions/{submission_id}", response_model=SubmissionDetailOut)
async def get_submission(submission_id: str, db: AsyncSession = Depends(get_db)) -> SubmissionDetailOut:
    """Return one submission with nested learner and item details."""
    result = await db.execute(
        select(Submission)
        .where(Submission.id == submission_id)
        .options(
            selectinload(Submission.item).selectinload(AssessmentItem.topic),
            selectinload(Submission.learner),
        )
    )
    sub = result.scalar_one_or_none()
    if not sub:
        raise AppError(404, "not_found", "Submission not found.", "SUBMISSION_NOT_FOUND")

    item_out = None
    if sub.item:
        item_out = AssessmentItemOut(
            id=sub.item.id,
            topic_id=sub.item.topic_id,
            prompt_en=sub.item.prompt_en,
            prompt_fil=sub.item.prompt_fil,
            answer_type=sub.item.answer_type,
            tolerance_mode=sub.item.tolerance_mode,
            difficulty=sub.item.difficulty,
            topic=TopicOut.model_validate(sub.item.topic) if sub.item.topic else None,
        )

    return SubmissionDetailOut(
        id=sub.id,
        learner_id=sub.learner_id,
        item_id=sub.item_id,
        numerical_answer=sub.numerical_answer,
        explanation_text=sub.explanation_text,
        language_detected=sub.language_detected,
        numerical_correct=sub.numerical_correct,
        numerical_score=sub.numerical_score,
        reasoning_quality=sub.reasoning_quality,
        reasoning_label=sub.reasoning_label,
        overall_score=sub.overall_score,
        tagged_misconceptions=sub.tagged_misconceptions or [],
        diagnostic_notes=sub.diagnostic_notes,
        created_at=sub.created_at,
        item=item_out,
        learner=LearnerOut.model_validate(sub.learner) if sub.learner else None,
    )


@router.get("/learners/{learner_id}/profiles", response_model=list[CompetencyProfileOut])
async def learner_profiles(learner_id: str, db: AsyncSession = Depends(get_db)) -> list[CompetencyProfileOut]:
    """List topic competency profiles for a learner."""
    result = await db.execute(
        sa_select(CompetencyProfile)
        .where(CompetencyProfile.learner_id == learner_id)
        .options(selectinload(CompetencyProfile.topic))
    )
    profiles = result.scalars().all()
    out: list[CompetencyProfileOut] = []
    for p in profiles:
        out.append(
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
                topic=TopicOut.model_validate(p.topic) if p.topic else None,
                updated_at=p.updated_at,
            )
        )
    return out


@router.get("/learners/{learner_id}/diagnostic", response_model=DiagnosticRecommendationOut)
async def learner_diagnostic(learner_id: str, db: AsyncSession = Depends(get_db)) -> DiagnosticRecommendationOut:
    """Return the teacher-facing diagnostic summary for one learner."""
    return await build_learner_diagnostic(db, learner_id)
