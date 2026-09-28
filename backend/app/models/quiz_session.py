"""Quiz room session and ordered item-junction models."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.base import generate_uuid

if TYPE_CHECKING:
    from app.models.assessment_response import AssessmentResponse
    from app.models.item import Item
    from app.models.user import User


class QuizSession(Base):
    """Active Quizizz-style room identified by a unique session code (e.g. MG-8492)."""

    __tablename__ = "quiz_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    session_code: Mapped[str] = mapped_column(String(16), unique=True, index=True, nullable=False)
    teacher_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    selected_topics: Mapped[list[Any]] = mapped_column(JSONB, nullable=False, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    teacher: Mapped[User] = relationship(back_populates="quiz_sessions")
    items: Mapped[list[QuizSessionItem]] = relationship(
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="QuizSessionItem.sequence_order",
    )
    responses: Mapped[list[AssessmentResponse]] = relationship(
        back_populates="session",
        cascade="all, delete-orphan",
    )


class QuizSessionItem(Base):
    """Ordered link between a QuizSession and an Item in the room sequence."""

    __tablename__ = "quiz_session_items"
    __table_args__ = (
        UniqueConstraint("session_id", "item_id", name="uq_quiz_session_item"),
        UniqueConstraint("session_id", "sequence_order", name="uq_quiz_session_sequence"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    session_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("quiz_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    item_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("items.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    sequence_order: Mapped[int] = mapped_column(Integer, nullable=False)

    session: Mapped[QuizSession] = relationship(back_populates="items")
    item: Mapped[Item] = relationship(back_populates="session_links")
