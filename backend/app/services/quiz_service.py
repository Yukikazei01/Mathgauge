"""Quiz room creation, join lookup, and dual-input submission orchestration."""

from __future__ import annotations

import random
import string

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.core.errors import AppError
from app.models.assessment_response import AssessmentResponse
from app.models.item import Item
from app.models.quiz_session import QuizSession, QuizSessionItem
from app.models.user import User
from app.schemas.quiz import (
    QuizCreateRequest,
    QuizCreateResponse,
    QuizItemPublic,
    QuizJoinResponse,
    StudentSubmissionCreate,
    StudentSubmissionResponse,
)
from app.services.language import validate_english_explanation
from app.services.numerical_eval import evaluate_numerical


def generate_session_code() -> str:
    """Build a unique-style room code like MG-7301 (MG- + 4 digits)."""
    digits = "".join(random.choices(string.digits, k=4))
    return f"MG-{digits}"


async def _ensure_unique_session_code(session: AsyncSession, attempts: int = 12) -> str:
    """Generate a session_code that does not collide with existing quiz rooms."""
    for _ in range(attempts):
        code = generate_session_code()
        existing = await session.scalar(select(QuizSession.id).where(QuizSession.session_code == code))
        if existing is None:
            return code
    raise AppError(
        500,
        "session_code_generation_failed",
        "Could not allocate a unique session code. Retry shortly.",
        "SESSION_CODE_EXHAUSTED",
    )


async def select_matching_items(
    session: AsyncSession,
    *,
    grade_level: int,
    topics: list[str],
    item_count: int,
) -> list[Item]:
    """Auto-pull up to N bank items matching grade level and selected topics."""
    normalized = [t.strip() for t in topics if t.strip()]
    if not normalized:
        raise AppError(
            422,
            "validation_error",
            "At least one topic is required.",
            "TOPICS_REQUIRED",
        )

    result = await session.execute(
        select(Item)
        .where(Item.grade_level == grade_level, Item.topic.in_(normalized))
        .order_by(func.random())
        .limit(item_count)
    )
    items = list(result.scalars().all())
    if not items:
        raise AppError(
            404,
            "not_found",
            "No items found for the selected grade level and topics.",
            "ITEMS_NOT_FOUND",
            meta={"grade_level": grade_level, "topics": normalized},
        )
    return items


async def create_quiz(
    session: AsyncSession,
    payload: QuizCreateRequest,
    *,
    teacher_id: str,
) -> QuizCreateResponse:
    """Create an active QuizSession, attach N matching items, and return the room code."""
    teacher = await session.get(User, teacher_id)
    if teacher is None:
        raise AppError(404, "not_found", "Teacher account not found.", "TEACHER_NOT_FOUND")

    settings = get_settings()
    item_count = payload.item_count or settings.default_quiz_item_count
    items = await select_matching_items(
        session,
        grade_level=payload.grade_level,
        topics=payload.selected_topics,
        item_count=item_count,
    )

    session_code = await _ensure_unique_session_code(session)
    quiz = QuizSession(
        session_code=session_code,
        teacher_id=teacher.id,
        selected_topics=list(payload.selected_topics),
        is_active=True,
    )
    session.add(quiz)
    await session.flush()

    for order, item in enumerate(items, start=1):
        session.add(
            QuizSessionItem(
                session_id=quiz.id,
                item_id=item.id,
                sequence_order=order,
            )
        )
    await session.flush()
    await session.refresh(quiz)

    return QuizCreateResponse(
        session_id=quiz.id,
        session_code=quiz.session_code,
        teacher_id=quiz.teacher_id,
        grade_level=payload.grade_level,
        selected_topics=list(quiz.selected_topics or []),
        item_count=len(items),
        is_active=quiz.is_active,
        created_at=quiz.created_at,
    )


async def join_quiz(session: AsyncSession, session_code: str) -> QuizJoinResponse:
    """Validate a room code and return public session details + prompts (no keys)."""
    code = session_code.strip().upper()
    result = await session.execute(
        select(QuizSession)
        .where(QuizSession.session_code == code)
        .options(selectinload(QuizSession.items).selectinload(QuizSessionItem.item))
    )
    quiz = result.scalar_one_or_none()
    if quiz is None:
        raise AppError(404, "not_found", "Quiz room not found for that session code.", "SESSION_NOT_FOUND")
    if not quiz.is_active:
        raise AppError(410, "gone", "This quiz room is no longer active.", "SESSION_INACTIVE")

    public_items: list[QuizItemPublic] = []
    for link in sorted(quiz.items, key=lambda row: row.sequence_order):
        item = link.item
        if item is None:
            continue
        public_items.append(
            QuizItemPublic(
                id=item.id,
                grade_level=item.grade_level,
                topic=item.topic,
                prompt=item.prompt,
                sequence_order=link.sequence_order,
            )
        )

    return QuizJoinResponse(
        session_id=quiz.id,
        session_code=quiz.session_code,
        selected_topics=list(quiz.selected_topics or []),
        is_active=quiz.is_active,
        created_at=quiz.created_at,
        items=public_items,
    )


async def submit_response(
    session: AsyncSession,
    payload: StudentSubmissionCreate,
) -> StudentSubmissionResponse:
    """Validate English explanation, score numerical answer, and persist AssessmentResponse."""
    language_error = validate_english_explanation(payload.student_explanation)
    if language_error:
        raise AppError(422, "validation_error", language_error, "ENGLISH_EXPLANATION_REQUIRED")

    quiz = await session.get(QuizSession, payload.session_id)
    if quiz is None:
        raise AppError(404, "not_found", "Quiz session not found.", "SESSION_NOT_FOUND")
    if not quiz.is_active:
        raise AppError(410, "gone", "This quiz room is no longer active.", "SESSION_INACTIVE")

    link = await session.scalar(
        select(QuizSessionItem).where(
            QuizSessionItem.session_id == quiz.id,
            QuizSessionItem.item_id == payload.item_id,
        )
    )
    if link is None:
        raise AppError(
            400,
            "invalid_request",
            "Item is not part of this quiz session.",
            "ITEM_NOT_IN_SESSION",
        )

    item = await session.get(Item, payload.item_id)
    if item is None:
        raise AppError(404, "not_found", "Assessment item not found.", "ITEM_NOT_FOUND")

    numerical = evaluate_numerical(payload.student_numerical, item.expected_numerical)

    response = AssessmentResponse(
        session_id=quiz.id,
        student_name=payload.student_name.strip(),
        item_id=item.id,
        student_numerical=payload.student_numerical.strip(),
        is_num_correct=numerical.is_correct,
        student_explanation=payload.student_explanation.strip(),
        reasoning_label=None,  # Filled by reasoning classifier in a later slice.
        misconception_id=None,  # Filled by pgvector matching in a later slice.
    )
    session.add(response)
    await session.flush()
    await session.refresh(response)

    return StudentSubmissionResponse.model_validate(response)
