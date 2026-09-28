"""Shared helpers for SQLAlchemy model primary keys."""

from uuid import uuid4


def generate_uuid() -> str:
    """Return a new UUID4 string suitable for primary-key columns."""
    return str(uuid4())
