"""Unified dual-input assessment evaluation pipeline (numerical + AI)."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models.assessment_response import AssessmentResponse
from app.models.item import Item
from app.models.quiz_session import QuizSession, QuizSessionItem
from app.schemas.quiz import StudentSubmissionCreate, StudentSubmissionResponse
from app.services.ai_engine import get_misconception_matcher, get_reasoning_classifier
from app.services.language import validate_english_explanation
from app.services.numerical_eval import evaluate_numerical


async def evaluate_and_save_submission(
    session: AsyncSession,
    payload: StudentSubmissionCreate,
) -> StudentSubmissionResponse:
    """Run numerical + reasoning + misconception tagging and persist AssessmentResponse.

    Single execution flow used by POST /assessments/submit (and quiz submit alias).
    """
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

    explanation = payload.student_explanation.strip()

    # 1) Numerical accuracy
    numerical = evaluate_numerical(payload.student_numerical, item.expected_numerical)

    # 2) Reasoning quality (0 Flawed / 1 Partial / 2 Sound)
    classifier = get_reasoning_classifier()
    reasoning = classifier.predict(explanation)

    # 3) Misconception tagging via pgvector cosine distance
    matcher = get_misconception_matcher()
    match = await matcher.find_top_match(session, explanation, topic=item.topic)
    # Skip misconception tags when reasoning is already Sound and the answer is correct.
    misconception_id = None if (reasoning.score == 2 and numerical.is_correct) else (
        match.misconception_id if match else None
    )

    response = AssessmentResponse(
        session_id=quiz.id,
        student_name=payload.student_name.strip(),
        item_id=item.id,
        student_numerical=payload.student_numerical.strip(),
        is_num_correct=numerical.is_correct,
        student_explanation=explanation,
        reasoning_label=reasoning.label,
        misconception_id=misconception_id,
    )
    session.add(response)
    await session.flush()
    await session.refresh(response)

    return StudentSubmissionResponse.model_validate(response)
