from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class APIModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Topics / Items ---


class TopicOut(APIModel):
    id: str
    code: str
    name: str
    grade_level: int
    description: str


class AssessmentItemOut(APIModel):
    id: str
    topic_id: str
    prompt_en: str
    prompt_fil: str
    answer_type: str
    tolerance_mode: str
    difficulty: int
    topic: TopicOut | None = None


class AssessmentItemPublic(APIModel):
    """Student-facing item (no expected answer)."""

    id: str
    topic_id: str
    prompt_en: str
    prompt_fil: str
    answer_type: str
    difficulty: int
    topic_name: str | None = None
    topic_code: str | None = None


# --- Learners ---


class LearnerCreate(BaseModel):
    display_name: str = Field(min_length=1, max_length=128)
    grade_level: int = Field(ge=4, le=6)
    section: str = ""
    language_pref: Literal["en", "fil", "taglish"] = "taglish"


class LearnerOut(APIModel):
    id: str
    display_name: str
    grade_level: int
    section: str
    language_pref: str
    created_at: datetime | None = None


# --- Submissions ---


class SubmissionCreate(BaseModel):
    learner_id: str
    item_id: str
    numerical_answer: str = Field(min_length=1, max_length=128)
    explanation_text: str = Field(min_length=3, max_length=4000)


class MisconceptionMatchOut(BaseModel):
    code: str
    label: str
    similarity: float
    remediation_hint: str


class SubmissionOut(APIModel):
    id: str
    learner_id: str
    item_id: str
    numerical_answer: str
    explanation_text: str
    language_detected: str
    numerical_correct: bool
    numerical_score: float
    reasoning_quality: int
    reasoning_label: str
    overall_score: float
    tagged_misconceptions: list[Any]
    diagnostic_notes: str
    created_at: datetime | None = None


class SubmissionDetailOut(SubmissionOut):
    item: AssessmentItemOut | None = None
    learner: LearnerOut | None = None


# --- Competency ---


class CompetencyProfileOut(APIModel):
    id: str
    learner_id: str
    topic_id: str
    attempts: int
    avg_numerical_score: float
    avg_reasoning_score: float
    avg_overall_score: float
    competency_level: str
    common_misconceptions: list[Any]
    recommendation: str
    topic: TopicOut | None = None
    updated_at: datetime | None = None


class DiagnosticRecommendationOut(BaseModel):
    learner_id: str
    learner_name: str
    grade_level: int
    profiles: list[CompetencyProfileOut]
    priority_topics: list[str]
    teacher_summary: str


class HealthOut(BaseModel):
    status: str
    app: str
    version: str
    ai_mode: str
    database: str
