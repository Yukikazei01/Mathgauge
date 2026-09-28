"""Student dual-input assessment response captured inside a quiz room."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.base import generate_uuid

if TYPE_CHECKING:
    from app.models.item import Item
    from app.models.misconception import Misconception
    from app.models.quiz_session import QuizSession


class AssessmentResponse(Base):
    """One student's numerical + English explanation submission for a session item."""

    __tablename__ = "assessment_responses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    session_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("quiz_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    student_name: Mapped[str] = mapped_column(String(255), nullable=False)
    item_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("items.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    student_numerical: Mapped[str] = mapped_column(String(128), nullable=False)
    is_num_correct: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # English-only explanation text for the current NLP evaluation phase.
    student_explanation: Mapped[str] = mapped_column(Text, nullable=False)
    reasoning_label: Mapped[str | None] = mapped_column(String(32), nullable=True)
    misconception_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("misconceptions.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        index=True,
    )

    session: Mapped[QuizSession] = relationship(back_populates="responses")
    item: Mapped[Item] = relationship(back_populates="responses")
    misconception: Mapped[Misconception | None] = relationship(back_populates="responses")
