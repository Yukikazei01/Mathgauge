"""Teacher diagnostic dashboard endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.dashboard import StudentDiagnosticOut, TopicCompetencyOut
from app.services.competency_engine import build_student_diagnostic

router = APIRouter(prefix="/teachers", tags=["teachers"])


@router.get("/dashboard/{student_id}", response_model=StudentDiagnosticOut)
async def teacher_student_dashboard(
    student_id: str,
    db: AsyncSession = Depends(get_db),
) -> StudentDiagnosticOut:
    """Return a structured topic-level diagnostic profile for one learner.

    `student_id` is the Name/LRN captured when joining a room (`student_name`).
    Aggregates the most recent N responses into Mastered / Developing / Remedial bands.
    """
    profile = await build_student_diagnostic(db, student_id)
    return StudentDiagnosticOut(
        student_id=profile.student_id,
        window_n=profile.window_n,
        total_responses_in_window=profile.total_responses_in_window,
        topics=[TopicCompetencyOut.model_validate(t, from_attributes=True) for t in profile.topics],
        priority_topics=profile.priority_topics,
        teacher_summary=profile.teacher_summary,
    )
