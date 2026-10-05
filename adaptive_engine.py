"""Rule-Based Ladder Adaptive Engine for MathGauge.

Implements:
- Initial starting tier at 'Beginning'.
- Dual-input evaluation (numerical correctness + NLP reasoning quality).
- Ladder Adaptation Rules:
    * Promotion: 2 consecutive correct answers (both correct numerical answer + valid reasoning) -> Move up 1 tier.
    * Demotion: 2 consecutive incorrect answers -> Move down 1 tier.
    * Maintain tier otherwise.
- Prevention of repeating previously answered questions within the same session.
- Seamless fallback handling when a tier's question pool is exhausted.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, List, Optional

from database import get_questions_by_topic_and_tier
from evaluators import evaluate_numerical_answer, evaluate_student_reasoning, NumericalResult, ReasoningResult

logger = logging.getLogger(__name__)

# Ordered ladder tiers
TIER_ORDER: list[str] = ["Beginning", "Developing", "Proficient"]

MAX_QUESTIONS_PER_SESSION: int = 10


@dataclass
class ItemEvaluation:
    """Consolidated outcome of evaluating a single test item."""
    question_id: str
    assigned_tier: str
    student_answer: str
    student_explanation: str
    numerical_result: NumericalResult
    reasoning_result: ReasoningResult
    is_fully_correct: bool  # True only if numerical is correct AND reasoning is valid
    previous_tier: str
    new_tier: str
    action_taken: str  # "PROMOTED" | "DEMOTED" | "MAINTAINED"
    consecutive_correct: int
    consecutive_incorrect: int


@dataclass
class AdaptiveSessionState:
    """In-memory tracking structure for a student's adaptive ladder progression."""
    session_id: str
    student_id: str
    student_name: str
    main_topic: str
    current_tier: str = "Beginning"
    consecutive_correct: int = 0
    consecutive_incorrect: int = 0
    max_questions: int = MAX_QUESTIONS_PER_SESSION
    answered_question_ids: List[str] = field(default_factory=list)
    history: List[ItemEvaluation] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        """Convert state summary to dictionary."""
        return {
            "session_id": self.session_id,
            "student_id": self.student_id,
            "student_name": self.student_name,
            "main_topic": self.main_topic,
            "current_tier": self.current_tier,
            "consecutive_correct": self.consecutive_correct,
            "consecutive_incorrect": self.consecutive_incorrect,
            "total_items": len(self.answered_question_ids),
            "max_questions": self.max_questions,
        }


def get_next_question(
    session_state: AdaptiveSessionState,
    db_path: Optional[str] = None,
) -> Optional[dict[str, Any]]:
    """Select the next question for the student based on current tier and history.
    
    Ensures:
    1. The question belongs to the selected topic and current competency tier.
    2. Previously answered questions in this session are never repeated.
    3. If the current tier is exhausted, seamlessly checks adjacent tiers or available items.
    """
    if len(session_state.answered_question_ids) >= session_state.max_questions:
        return None

    topic = session_state.main_topic
    tier = session_state.current_tier
    kwargs = {"db_path": db_path} if db_path else {}

    # 1. Fetch available questions in the current tier
    candidates = get_questions_by_topic_and_tier(topic, tier, **kwargs)
    unanswered = [q for q in candidates if q["question_id"] not in session_state.answered_question_ids]

    if unanswered:
        return unanswered[0]

    # 2. Tier exhausted fallback: Search neighboring tiers
    logger.info("Tier '%s' exhausted for topic '%s'. Searching adjacent tiers.", tier, topic)
    curr_idx = TIER_ORDER.index(tier) if tier in TIER_ORDER else 0

    # Try moving to higher tiers if available, then lower tiers
    search_order: list[str] = []
    for offset in [1, -1, 2, -2]:
        target_idx = curr_idx + offset
        if 0 <= target_idx < len(TIER_ORDER):
            search_order.append(TIER_ORDER[target_idx])

    for fallback_tier in search_order:
        tier_candidates = get_questions_by_topic_and_tier(topic, fallback_tier, **kwargs)
        tier_unanswered = [q for q in tier_candidates if q["question_id"] not in session_state.answered_question_ids]
        if tier_unanswered:
            # Shift session current tier to the fallback tier
            session_state.current_tier = fallback_tier
            return tier_unanswered[0]

    # All questions in this topic have been answered
    return None


def evaluate_and_adapt(
    session_state: AdaptiveSessionState,
    question: dict[str, Any],
    student_answer: str,
    student_explanation: str,
) -> ItemEvaluation:
    """Evaluate dual-input response and apply Rule-Based Ladder Adaptive transitions.
    
    Ladder Rules:
    - Both numerical answer is correct AND reasoning quality is valid -> Success.
    - Otherwise -> Failure.
    - Promotion: 2 consecutive successes -> Move up 1 tier (Beginning -> Developing -> Proficient).
      Reset consecutive counters.
    - Demotion: 2 consecutive failures -> Move down 1 tier (Proficient -> Developing -> Beginning).
      Reset consecutive counters.
    - Otherwise: Maintain current tier and increment appropriate consecutive counter.
    """
    # 1. Numerical evaluation
    num_result = evaluate_numerical_answer(
        student_answer=student_answer,
        expected_answer=question["correct_answer"],
    )

    # 2. NLP reasoning evaluation
    reason_result = evaluate_student_reasoning(
        student_explanation=student_explanation,
        expected_reasoning=question["expected_reasoning"],
    )

    # Fully correct requires both valid numerical answer and sound/partial valid reasoning
    is_fully_correct = bool(num_result.is_correct and reason_result.is_valid_reasoning)

    previous_tier = session_state.current_tier
    curr_tier_idx = TIER_ORDER.index(previous_tier) if previous_tier in TIER_ORDER else 0
    action_taken = "MAINTAINED"

    if is_fully_correct:
        session_state.consecutive_correct += 1
        session_state.consecutive_incorrect = 0

        # Promotion rule: 2 consecutive correct answers
        if session_state.consecutive_correct >= 2:
            if curr_tier_idx < len(TIER_ORDER) - 1:
                curr_tier_idx += 1
                action_taken = "PROMOTED"
            else:
                action_taken = "MAINTAINED (AT MAX TIER)"
            # Reset consecutive count upon tier transition or max tier cap
            session_state.consecutive_correct = 0
    else:
        session_state.consecutive_incorrect += 1
        session_state.consecutive_correct = 0

        # Demotion rule: 2 consecutive incorrect answers
        if session_state.consecutive_incorrect >= 2:
            if curr_tier_idx > 0:
                curr_tier_idx -= 1
                action_taken = "DEMOTED"
            else:
                action_taken = "MAINTAINED (AT MIN TIER)"
            # Reset consecutive count upon tier transition or min tier floor
            session_state.consecutive_incorrect = 0

    new_tier = TIER_ORDER[curr_tier_idx]
    session_state.current_tier = new_tier

    # Track answered question
    session_state.answered_question_ids.append(question["question_id"])

    item_eval = ItemEvaluation(
        question_id=question["question_id"],
        assigned_tier=question["competency_level"],
        student_answer=student_answer,
        student_explanation=student_explanation,
        numerical_result=num_result,
        reasoning_result=reason_result,
        is_fully_correct=is_fully_correct,
        previous_tier=previous_tier,
        new_tier=new_tier,
        action_taken=action_taken,
        consecutive_correct=session_state.consecutive_correct,
        consecutive_incorrect=session_state.consecutive_incorrect,
    )

    session_state.history.append(item_eval)
    return item_eval

def classify_response_tier(is_correct: bool | int, reasoning_score: float | int) -> str:
    """Classify a single student response into Beginning, Developing, or Proficient."""
    corr = bool(int(is_correct))
    score = float(reasoning_score)
    if corr and score >= 1.5:
        return "Proficient"
    elif corr or score >= 1.5:
        return "Developing"
    else:
        return "Beginning"


def determine_session_competency_tier(tiers: list[str]) -> str:
    """Determine the final competency tier for a test session based on sequence of tiers."""
    if not tiers:
        return "Beginning"
    return tiers[-1]
