"""Pydantic v2 request/response schemas for quiz workflows."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class APIModel(BaseModel):
    """Shared ORM-friendly base for response models."""

    model_config = ConfigDict(from_attributes=True)


class QuizCreateRequest(BaseModel):
    """Teacher request to open a room by grade level and MATATAG topics."""

    grade_level: int = Field(..., ge=4, le=6, description="Target grade level (4-6).")
    selected_topics: list[str] = Field(
        ...,
        min_length=1,
        description="MATATAG topic labels used to pull matching items.",
    )
    item_count: int = Field(
        default=5,
        ge=1,
        le=50,
        description="Number of items (N) to auto-pull from the item bank.",
    )


class QuizCreateResponse(APIModel):
    """Payload returned after a quiz room is created."""

    session_id: str
    session_code: str
    teacher_id: str
    grade_level: int
    selected_topics: list[str]
    item_count: int
    is_active: bool
    created_at: datetime


class QuizItemPublic(APIModel):
    """Student-facing item fields with solution keys withheld."""

    id: str
    grade_level: int
    topic: str
    prompt: str
    sequence_order: int


class QuizJoinResponse(APIModel):
    """Public join payload: session metadata plus prompts without answers."""

    session_id: str
    session_code: str
    selected_topics: list[str]
    is_active: bool
    created_at: datetime
    items: list[QuizItemPublic]


class StudentSubmissionCreate(BaseModel):
    """Student dual-input submission for one item inside an active room."""

    session_id: str
    student_name: str = Field(..., min_length=1, max_length=255)
    item_id: str
    student_numerical: str = Field(..., min_length=1, max_length=128)
    student_explanation: str = Field(
        ...,
        min_length=1,
        description="English typed explanation required for the current NLP phase.",
    )


class StudentSubmissionResponse(APIModel):
    """Persisted submission result after numerical verification."""

    id: str
    session_id: str
    student_name: str
    item_id: str
    student_numerical: str
    is_num_correct: bool
    student_explanation: str
    reasoning_label: str | None = None
    misconception_id: str | None = None
    timestamp: datetime
