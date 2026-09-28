"""Misconception catalog with pgvector prototype embeddings."""

from __future__ import annotations

from typing import TYPE_CHECKING

from pgvector.sqlalchemy import Vector
from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.base import generate_uuid

if TYPE_CHECKING:
    from app.models.assessment_response import AssessmentResponse


class Misconception(Base):
    """Known mathematical error profile matched via cosine similarity on embeddings."""

    __tablename__ = "misconceptions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    topic: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    # 768-dim SBERT prototype embedding for pgvector cosine distance (`<=>`).
    prototype_embedding: Mapped[list[float]] = mapped_column(Vector(768), nullable=False)

    responses: Mapped[list[AssessmentResponse]] = relationship(back_populates="misconception")
