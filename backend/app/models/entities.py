"""SQLAlchemy ORM models for MathGauge."""

from datetime import datetime
from typing import Any
from uuid import uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


def _uuid() -> str:
    """Generate a string UUID primary key for ORM rows."""
    return str(uuid4())


class Topic(Base):
    __tablename__ = "topics"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    code: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(255))
    grade_level: Mapped[int] = mapped_column(Integer)
    description: Mapped[str] = mapped_column(Text, default="")

    items: Mapped[list["AssessmentItem"]] = relationship(back_populates="topic")
    misconceptions: Mapped[list["Misconception"]] = relationship(back_populates="topic")


class AssessmentItem(Base):
    __tablename__ = "assessment_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    topic_id: Mapped[str] = mapped_column(ForeignKey("topics.id"), index=True)
    prompt_en: Mapped[str] = mapped_column(Text)
    prompt_fil: Mapped[str] = mapped_column(Text, default="")
    expected_answer: Mapped[str] = mapped_column(String(128))
    answer_type: Mapped[str] = mapped_column(String(32), default="number")  # number | fraction | expression
    tolerance_mode: Mapped[str] = mapped_column(String(16), default="tolerant")  # strict | tolerant
    difficulty: Mapped[int] = mapped_column(Integer, default=2)  # 1-5
    rubric_keywords: Mapped[list[Any]] = mapped_column(JSON, default=list)

    topic: Mapped["Topic"] = relationship(back_populates="items")
    submissions: Mapped[list["Submission"]] = relationship(back_populates="item")


class Misconception(Base):
    """Misconception catalog with vector embedding for cosine similarity matching.

    Production (PostgreSQL + pgvector): store embedding in a VECTOR(768) column.
    Local demo (SQLite): store embedding as JSON float array; similarity computed in Python.
    """

    __tablename__ = "misconceptions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    topic_id: Mapped[str] = mapped_column(ForeignKey("topics.id"), index=True)
    code: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    label: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text)
    example_phrases: Mapped[list[Any]] = mapped_column(JSON, default=list)
    remediation_hint: Mapped[str] = mapped_column(Text, default="")
    # 768-dim SBERT embedding (JSON for SQLite; migrate to pgvector VECTOR in Postgres)
    embedding: Mapped[list[Any]] = mapped_column(JSON, default=list)

    topic: Mapped["Topic"] = relationship(back_populates="misconceptions")


class Learner(Base):
    __tablename__ = "learners"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    display_name: Mapped[str] = mapped_column(String(128))
    grade_level: Mapped[int] = mapped_column(Integer)
    section: Mapped[str] = mapped_column(String(64), default="")
    language_pref: Mapped[str] = mapped_column(String(16), default="taglish")  # en | fil | taglish
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    submissions: Mapped[list["Submission"]] = relationship(back_populates="learner")
    competency_profiles: Mapped[list["CompetencyProfile"]] = relationship(back_populates="learner")


class Submission(Base):
    __tablename__ = "submissions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id"), index=True)
    item_id: Mapped[str] = mapped_column(ForeignKey("assessment_items.id"), index=True)
    numerical_answer: Mapped[str] = mapped_column(String(128))
    explanation_text: Mapped[str] = mapped_column(Text)
    language_detected: Mapped[str] = mapped_column(String(16), default="unknown")

    numerical_correct: Mapped[bool] = mapped_column(Boolean, default=False)
    numerical_score: Mapped[float] = mapped_column(Float, default=0.0)
    reasoning_quality: Mapped[int] = mapped_column(Integer, default=0)  # 0 Flawed, 1 Partial, 2 Sound
    reasoning_label: Mapped[str] = mapped_column(String(32), default="Flawed")
    overall_score: Mapped[float] = mapped_column(Float, default=0.0)

    tagged_misconceptions: Mapped[list[Any]] = mapped_column(JSON, default=list)
    diagnostic_notes: Mapped[str] = mapped_column(Text, default="")
    embedding: Mapped[list[Any]] = mapped_column(JSON, default=list)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    learner: Mapped["Learner"] = relationship(back_populates="submissions")
    item: Mapped["AssessmentItem"] = relationship(back_populates="submissions")


class CompetencyProfile(Base):
    __tablename__ = "competency_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id"), index=True)
    topic_id: Mapped[str] = mapped_column(ForeignKey("topics.id"), index=True)

    attempts: Mapped[int] = mapped_column(Integer, default=0)
    avg_numerical_score: Mapped[float] = mapped_column(Float, default=0.0)
    avg_reasoning_score: Mapped[float] = mapped_column(Float, default=0.0)
    avg_overall_score: Mapped[float] = mapped_column(Float, default=0.0)
    competency_level: Mapped[str] = mapped_column(String(32), default="Emerging")
    common_misconceptions: Mapped[list[Any]] = mapped_column(JSON, default=list)
    recommendation: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    learner: Mapped["Learner"] = relationship(back_populates="competency_profiles")
    topic: Mapped["Topic"] = relationship()
