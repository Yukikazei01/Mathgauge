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
from app.models.misconception import Misconception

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
class FlaggedExplanationExcerpt:
    """Student explanation snippet tagged with a misconception (if any)."""

    response_id: str
    topic: str
    explanation: str
    reasoning_label: str | None
    misconception_code: str | None
    misconception_description: str | None
    is_num_correct: bool


@dataclass
class StudentDiagnosticProfile:
    """Structured diagnostic decision-support payload for the teacher dashboard."""

    student_id: str
    window_n: int
    total_responses_in_window: int
    topics: list[TopicCompetencyStats]
    priority_topics: list[str]
    teacher_summary: str
    flagged_excerpts: list[FlaggedExplanationExcerpt] = field(default_factory=list)


@dataclass
class ClassStudentSummary:
    """Compact learner row for the class dashboard roster."""

    student_id: str
    response_count: int
    dominant_level: str
    priority_topics: list[str]


@dataclass
class ClassTopicBreakdown:
    """Counts of competency bands for one topic across the class."""

    topic: str
    mastered: int = 0
    developing: int = 0
    remedial: int = 0


@dataclass
class ClassMisconceptionFrequency:
    """How often a misconception code appears in recent class responses."""

    code: str
    description: str
    count: int


@dataclass
class ClassDashboardProfile:
    """Class-wide competency summary for teacher decision support."""

    window_n: int
    student_count: int
    students: list[ClassStudentSummary]
    topic_breakdown: list[ClassTopicBreakdown]
    misconception_frequency: list[ClassMisconceptionFrequency]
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

    # Prefer misconception-tagged explanations for the drill-down modal; fall back to recent.
    flagged: list[FlaggedExplanationExcerpt] = []
    for row in responses:
        if row.misconception is None and len(flagged) >= 8:
            continue
        if row.misconception is None and any(r.misconception is not None for r in responses):
            # Skip untagged rows while tagged ones are available.
            continue
        flagged.append(
            FlaggedExplanationExcerpt(
                response_id=row.id,
                topic=row.item.topic if row.item is not None else "Unknown",
                explanation=row.student_explanation,
                reasoning_label=row.reasoning_label,
                misconception_code=row.misconception.code if row.misconception else None,
                misconception_description=row.misconception.description if row.misconception else None,
                is_num_correct=row.is_num_correct,
            )
        )
        if len(flagged) >= 8:
            break
    if not flagged:
        for row in responses[:5]:
            flagged.append(
                FlaggedExplanationExcerpt(
                    response_id=row.id,
                    topic=row.item.topic if row.item is not None else "Unknown",
                    explanation=row.student_explanation,
                    reasoning_label=row.reasoning_label,
                    misconception_code=None,
                    misconception_description=None,
                    is_num_correct=row.is_num_correct,
                )
            )

    return StudentDiagnosticProfile(
        student_id=learner_key,
        window_n=window_n,
        total_responses_in_window=len(responses),
        topics=topic_stats,
        priority_topics=priority,
        teacher_summary=summary,
        flagged_excerpts=flagged,
    )


def _dominant_level(topics: list[TopicCompetencyStats]) -> str:
    """Pick the most urgent competency band across a learner's topics."""
    if any(t.competency_level == "Remedial" for t in topics):
        return "Remedial"
    if any(t.competency_level == "Developing" for t in topics):
        return "Developing"
    return "Mastered"


async def build_class_dashboard(session: AsyncSession) -> ClassDashboardProfile:
    """Aggregate class-wide topic bands and misconception frequencies for the teacher summary view."""
    settings = get_settings()
    window_n = settings.competency_window_n

    names_result = await session.execute(
        select(AssessmentResponse.student_name)
        .distinct()
        .order_by(AssessmentResponse.student_name.asc())
    )
    student_names = [row[0] for row in names_result.all()]

    students: list[ClassStudentSummary] = []
    topic_band_counts: dict[str, Counter[str]] = defaultdict(Counter)
    misconception_counter: Counter[str] = Counter()
    misconception_descriptions: dict[str, str] = {}

    for name in student_names:
        try:
            profile = await build_student_diagnostic(session, name)
        except AppError:
            continue
        students.append(
            ClassStudentSummary(
                student_id=profile.student_id,
                response_count=profile.total_responses_in_window,
                dominant_level=_dominant_level(profile.topics),
                priority_topics=profile.priority_topics,
            )
        )
        for topic in profile.topics:
            topic_band_counts[topic.topic][topic.competency_level] += 1
            for code in topic.misconception_codes:
                misconception_counter[code] += 1

        # Pull descriptions from this learner's flagged excerpts when available.
        for excerpt in profile.flagged_excerpts:
            if excerpt.misconception_code and excerpt.misconception_description:
                misconception_descriptions[excerpt.misconception_code] = excerpt.misconception_description

    # Fill any missing misconception descriptions from the catalog.
    if misconception_counter:
        misc_rows = await session.execute(
            select(Misconception).where(Misconception.code.in_(list(misconception_counter.keys())))
        )
        for misc in misc_rows.scalars().all():
            misconception_descriptions.setdefault(misc.code, misc.description)

    topic_breakdown = [
        ClassTopicBreakdown(
            topic=topic,
            mastered=counts.get("Mastered", 0),
            developing=counts.get("Developing", 0),
            remedial=counts.get("Remedial", 0),
        )
        for topic, counts in sorted(topic_band_counts.items(), key=lambda kv: kv[0])
    ]

    misconception_frequency = [
        ClassMisconceptionFrequency(
            code=code,
            description=misconception_descriptions.get(code, "Flagged mathematical misconception."),
            count=count,
        )
        for code, count in misconception_counter.most_common()
    ]

    remedial_learners = sum(1 for s in students if s.dominant_level == "Remedial")
    if not students:
        summary = "No learner submissions yet. Open a quiz room and collect dual-input responses."
    elif remedial_learners:
        summary = (
            f"{remedial_learners} of {len(students)} learners need Remedial support. "
            "Prioritize topics with the highest Remedial counts and apply mapped pedagogical actions."
        )
    else:
        summary = (
            f"Class of {len(students)} learners is mostly Developing/Mastered. "
            "Keep requiring English written justifications and monitor emerging misconception tags."
        )

    return ClassDashboardProfile(
        window_n=window_n,
        student_count=len(students),
        students=students,
        topic_breakdown=topic_breakdown,
        misconception_frequency=misconception_frequency,
        teacher_summary=summary,
    )
