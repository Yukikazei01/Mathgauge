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


class StudentDiagnosticOut(BaseModel):
    """Structured diagnostic JSON profile returned by the teacher dashboard."""

    student_id: str = Field(description="Learner Name/LRN string used at /join (student_name).")
    window_n: int
    total_responses_in_window: int
    topics: list[TopicCompetencyOut]
    priority_topics: list[str]
    teacher_summary: str
