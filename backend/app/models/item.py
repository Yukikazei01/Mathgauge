"""MATATAG curriculum item-bank model."""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.base import generate_uuid

if TYPE_CHECKING:
    from app.models.assessment_response import AssessmentResponse
    from app.models.quiz_session import QuizSessionItem


class Item(Base):
    """Assessment item pulled into quiz rooms by grade level and topic."""

    __tablename__ = "items"
    __table_args__ = (
        CheckConstraint("grade_level >= 4 AND grade_level <= 6", name="ck_items_grade_level"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    grade_level: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    topic: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    expected_numerical: Mapped[str] = mapped_column(String(128), nullable=False)
    canonical_reasoning: Mapped[str] = mapped_column(Text, nullable=False)

    session_links: Mapped[list[QuizSessionItem]] = relationship(back_populates="item")
    responses: Mapped[list[AssessmentResponse]] = relationship(back_populates="item")
