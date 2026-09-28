"""Competency synthesis engine: topic bands + pedagogical recommendations.

Converts raw AssessmentResponse AI outputs into teacher decision-support profiles.
Learners are identified by the Name/LRN string stored as `student_name` (no student auth).
"""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.core.errors import AppError
from app.models.assessment_response import AssessmentResponse

# Map persisted reasoning labels back to numeric scores (0 / 1 / 2).
REASONING_SCORE_BY_LABEL: dict[str, int] = {
    "Flawed": 0,
    "Partial": 1,
    "Sound": 2,
}

# Pre-defined teacher pedagogical strategy actions keyed by misconception_code.
MISCONCEPTION_RECOMMENDATIONS: dict[str, str] = {
    "FRAC-ADD-DENOMS": (
        "Use fraction bars with like denominators; emphasize that only numerators "
        "combine when denominators match. Avoid teaching 'add tops and bottoms'."
    ),
    "FRAC-NO-COMMON-DEN": (
        "Re-teach finding a least common denominator before operating on unlike "
        "fractions; start with visual area models, then symbolic conversion."
    ),
    "DEC-LONGER-LARGER": (
        "Align place-value charts and rewrite decimals to the same number of "
        "places (e.g., 0.5 → 0.50) before comparing magnitudes."
    ),
    "MULT-ADD-CONFUSION": (
        "Contrast joining vs equal-groups word problems; use arrays to show why "
        "multiplication (not addition) finds the total of equal groups."
    ),
    "AREA-PERIM-SWAP": (
        "Sort problem cues: 'cover / space inside' → area; 'fence / around' → "
        "perimeter. Have learners label the diagram before computing."
    ),
}

DEFAULT_RECOMMENDATION = (
    "Provide guided practice on this topic with written English justifications; "
    "reteach core representations before introducing multi-step items."
)


@dataclass
class TopicCompetencyStats:
    """Aggregated metrics for one topic within the learner's recent response window."""

    topic: str
    responses_considered: int = 0
    num_correct_rate: float = 0.0
    avg_reasoning_score: float = 0.0
    competency_level: str = "Remedial"
    misconception_codes: list[str] = field(default_factory=list)
    recurring_misconception_codes: list[str] = field(default_factory=list)
    recommendations: list[str] = field(default_factory=list)


@dataclass
class StudentDiagnosticProfile:
    """Structured diagnostic decision-support payload for the teacher dashboard."""

    student_id: str
    window_n: int
    total_responses_in_window: int
    topics: list[TopicCompetencyStats]
    priority_topics: list[str]
    teacher_summary: str


def reasoning_label_to_score(label: str | None) -> int:
    """Convert a stored reasoning label into a numeric score in {0, 1, 2}."""
    if not label:
        return 0
    return REASONING_SCORE_BY_LABEL.get(label, 0)


def recommend_for_misconception(code: str) -> str:
    """Map a misconception_code to a pre-defined pedagogical strategy action."""
    return MISCONCEPTION_RECOMMENDATIONS.get(code, DEFAULT_RECOMMENDATION)


def classify_competency(
    *,
    num_correct_rate: float,
    avg_reasoning_score: float,
    has_recurring_misconceptions: bool,
) -> str:
    """Assign Mastered / Developing / Remedial from rate thresholds and misconception recurrence.

    Rules (evaluated in order):
    - Remedial if recurring flagged misconceptions are present.
    - Mastered if num correct ≥ 80% AND avg reasoning ≥ 1.5.
    - Developing if num correct ≥ 60% OR avg reasoning ≥ 1.0.
    - Remedial otherwise.
    """
    if has_recurring_misconceptions:
        return "Remedial"
    if num_correct_rate >= 0.80 and avg_reasoning_score >= 1.5:
        return "Mastered"
    if num_correct_rate >= 0.60 or avg_reasoning_score >= 1.0:
        return "Developing"
    return "Remedial"


def _aggregate_topic(
    topic: str,
    rows: list[AssessmentResponse],
    *,
    recurring_min: int,
) -> TopicCompetencyStats:
    """Compute competency stats and recommendations for one topic's response set."""
    n = len(rows)
    correct = sum(1 for r in rows if r.is_num_correct)
    reasoning_scores = [reasoning_label_to_score(r.reasoning_label) for r in rows]
    num_correct_rate = correct / n if n else 0.0
    avg_reasoning = sum(reasoning_scores) / n if n else 0.0

    code_counter: Counter[str] = Counter()
    for r in rows:
        if r.misconception is not None:
            code_counter[r.misconception.code] += 1

    misconception_codes = [code for code, _ in code_counter.most_common()]
    recurring = [code for code, count in code_counter.items() if count >= recurring_min]

    level = classify_competency(
        num_correct_rate=num_correct_rate,
        avg_reasoning_score=avg_reasoning,
        has_recurring_misconceptions=bool(recurring),
    )

    recommendations: list[str] = []
    for code in recurring or misconception_codes[:2]:
        action = recommend_for_misconception(code)
        tip = f"[{code}] {action}"
        if tip not in recommendations:
            recommendations.append(tip)

    if level == "Remedial" and not recommendations:
        recommendations.append(DEFAULT_RECOMMENDATION)
    elif level == "Developing" and not recommendations:
        recommendations.append(
            f"Guided practice on {topic} with emphasis on written English justification."
        )
    elif level == "Mastered":
        recommendations = [
            f"Maintain spaced practice on {topic}; introduce enrichment / multi-step items."
        ]

    return TopicCompetencyStats(
        topic=topic,
        responses_considered=n,
        num_correct_rate=round(num_correct_rate, 4),
        avg_reasoning_score=round(avg_reasoning, 4),
        competency_level=level,
        misconception_codes=misconception_codes,
        recurring_misconception_codes=recurring,
        recommendations=recommendations,
    )


async def build_student_diagnostic(
    session: AsyncSession,
    student_id: str,
) -> StudentDiagnosticProfile:
    """Synthesize a topic-level diagnostic profile from the learner's past N responses.

    `student_id` is the Name/LRN string captured at `/join` (stored as student_name).
    """
    settings = get_settings()
    learner_key = student_id.strip()
    if not learner_key:
        raise AppError(422, "validation_error", "student_id is required.", "STUDENT_ID_REQUIRED")

    window_n = settings.competency_window_n
    result = await session.execute(
        select(AssessmentResponse)
        .where(AssessmentResponse.student_name == learner_key)
        .options(
            selectinload(AssessmentResponse.item),
            selectinload(AssessmentResponse.misconception),
        )
        .order_by(AssessmentResponse.timestamp.desc())
        .limit(window_n)
    )
    responses = list(result.scalars().all())
    if not responses:
        raise AppError(
            404,
            "not_found",
            "No assessment responses found for this student.",
            "STUDENT_RESPONSES_NOT_FOUND",
            meta={"student_id": learner_key},
        )

    by_topic: dict[str, list[AssessmentResponse]] = defaultdict(list)
    for row in responses:
        topic = row.item.topic if row.item is not None else "Unknown"
        by_topic[topic].append(row)

    topic_stats = [
        _aggregate_topic(
            topic,
            rows,
            recurring_min=settings.recurring_misconception_min_count,
        )
        for topic, rows in sorted(by_topic.items(), key=lambda kv: kv[0])
    ]

    # Priority: Remedial first, then Developing; Mastered omitted from priority list.
    priority = [
        t.topic
        for t in sorted(
            topic_stats,
            key=lambda t: {"Remedial": 0, "Developing": 1, "Mastered": 2}.get(t.competency_level, 3),
        )
        if t.competency_level in {"Remedial", "Developing"}
    ]

    if priority:
        summary = (
            f"{learner_key} needs priority support in {', '.join(priority)}. "
            "Review recurring misconception flags and apply the mapped pedagogical actions "
            "before the next formative check."
        )
    else:
        summary = (
            f"{learner_key} shows Mastered topic profiles in the recent window. "
            "Continue spaced practice and require written English justifications."
        )

    return StudentDiagnosticProfile(
        student_id=learner_key,
        window_n=window_n,
        total_responses_in_window=len(responses),
        topics=topic_stats,
        priority_topics=priority,
        teacher_summary=summary,
    )
