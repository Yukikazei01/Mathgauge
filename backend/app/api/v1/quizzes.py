"""Quiz room HTTP endpoints (create / join / submit)."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.quiz import (
    QuizCreateRequest,
    QuizCreateResponse,
    QuizJoinResponse,
    StudentSubmissionCreate,
    StudentSubmissionResponse,
)
from app.services import quiz_service

router = APIRouter(prefix="/quizzes", tags=["quizzes"])


@router.post("/create", response_model=QuizCreateResponse, status_code=201)
async def create_quiz(
    payload: QuizCreateRequest,
    teacher_id: str = Query(..., description="Teacher User.id until auth is added."),
    db: AsyncSession = Depends(get_db),
) -> QuizCreateResponse:
    """Teacher endpoint: pull matching items and return a unique room code."""
    return await quiz_service.create_quiz(db, payload, teacher_id=teacher_id)


@router.get("/join/{session_code}", response_model=QuizJoinResponse)
async def join_quiz(
    session_code: str,
    db: AsyncSession = Depends(get_db),
) -> QuizJoinResponse:
    """Public endpoint: validate a room code and return prompts without solution keys."""
    return await quiz_service.join_quiz(db, session_code)


@router.post("/submit", response_model=StudentSubmissionResponse, status_code=201)
async def submit_quiz_response(
    payload: StudentSubmissionCreate,
    db: AsyncSession = Depends(get_db),
) -> StudentSubmissionResponse:
    """Public endpoint: validate English explanation, check numerical answer, save response."""
    return await quiz_service.submit_response(db, payload)
