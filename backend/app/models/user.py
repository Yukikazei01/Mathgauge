"""Teacher / Admin account model."""

from __future__ import annotations

from enum import Enum
from typing import TYPE_CHECKING

from sqlalchemy import Enum as SAEnum
from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.base import generate_uuid

if TYPE_CHECKING:
    from app.models.quiz_session import QuizSession


class UserRole(str, Enum):
    """Allowed account roles for authenticated MathGauge users."""

    TEACHER = "teacher"
    ADMIN = "admin"


class User(Base):
    """Teacher or admin account that can create quiz sessions."""

    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        SAEnum(UserRole, name="user_role", native_enum=False),
        nullable=False,
        default=UserRole.TEACHER,
    )

    quiz_sessions: Mapped[list[QuizSession]] = relationship(
        back_populates="teacher",
        cascade="all, delete-orphan",
    )
