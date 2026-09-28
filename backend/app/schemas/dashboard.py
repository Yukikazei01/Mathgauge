"""Pydantic schemas for teacher diagnostic dashboard payloads."""

from pydantic import BaseModel, ConfigDict, Field


class TopicCompetencyOut(BaseModel):
    """Topic-level competency band and pedagogical recommendations."""

    model_config = ConfigDict(from_attributes=True)

    topic: str
    responses_considered: int
    num_correct_rate: float = Field(description="Share of numerically correct responses in [0, 1].")
    avg_reasoning_score: float = Field(description="Mean reasoning score in [0, 2].")
    competency_level: str = Field(description="Mastered | Developing | Remedial")
    misconception_codes: list[str]
    recurring_misconception_codes: list[str]
    recommendations: list[str]


class FlaggedExcerptOut(BaseModel):
    """Explanation excerpt for teacher drill-down, optionally misconception-tagged."""

    model_config = ConfigDict(from_attributes=True)

    response_id: str
    topic: str
    explanation: str
    reasoning_label: str | None = None
    misconception_code: str | None = None
    misconception_description: str | None = None
    is_num_correct: bool


class StudentDiagnosticOut(BaseModel):
    """Structured diagnostic JSON profile returned by the teacher dashboard."""

    student_id: str = Field(description="Learner Name/LRN string used at /join (student_name).")
    window_n: int
    total_responses_in_window: int
    topics: list[TopicCompetencyOut]
    priority_topics: list[str]
    teacher_summary: str
    flagged_excerpts: list[FlaggedExcerptOut] = Field(default_factory=list)


class ClassStudentSummaryOut(BaseModel):
    """Roster row for the class dashboard."""

    model_config = ConfigDict(from_attributes=True)

    student_id: str
    response_count: int
    dominant_level: str
    priority_topics: list[str]


class ClassTopicBreakdownOut(BaseModel):
    """Competency-band counts for one topic across learners."""

    model_config = ConfigDict(from_attributes=True)

    topic: str
    mastered: int
    developing: int
    remedial: int


class ClassMisconceptionFrequencyOut(BaseModel):
    """Frequency of a misconception code in the class window."""

    model_config = ConfigDict(from_attributes=True)

    code: str
    description: str
    count: int


class ClassDashboardOut(BaseModel):
    """Class-wide Mathematics competency summary for Recharts + roster UI."""

    window_n: int
    student_count: int
    students: list[ClassStudentSummaryOut]
    topic_breakdown: list[ClassTopicBreakdownOut]
    misconception_frequency: list[ClassMisconceptionFrequencyOut]
    teacher_summary: str
