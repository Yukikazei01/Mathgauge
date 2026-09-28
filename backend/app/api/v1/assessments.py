"""Assessment submission endpoints (full numerical + AI evaluation pipeline)."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.quiz import StudentSubmissionCreate, StudentSubmissionResponse
from app.services.assessment_service import evaluate_and_save_submission

router = APIRouter(prefix="/assessments", tags=["assessments"])


@router.post("/submit", response_model=StudentSubmissionResponse, status_code=201)
async def submit_assessment(
    payload: StudentSubmissionCreate,
    db: AsyncSession = Depends(get_db),
) -> StudentSubmissionResponse:
    """Evaluate numerical accuracy, reasoning quality, and misconception tag in one flow."""
    return await evaluate_and_save_submission(db, payload)
