"""FastAPI application entrypoint for the MathGauge data foundation."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import text

from app.core.config import get_settings
from app.db.session import Base, engine
import app.models  # noqa: F401 — register ORM mappers


async def init_db() -> None:
    """Ensure pgvector is available and create all mapped tables."""
    async with engine.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        await conn.run_sync(Base.metadata.create_all)


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Boot database schema on startup; dispose the engine on shutdown."""
    await init_db()
    yield
    await engine.dispose()


def create_app() -> FastAPI:
    """Build a minimal FastAPI app that exposes health for the data foundation."""
    settings = get_settings()
    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "MathGauge backend data foundation: PostgreSQL 16 + pgvector models "
            "for Quizizz-style room-code sessions."
        ),
        lifespan=lifespan,
    )

    @application.get("/health")
    async def health() -> dict[str, str]:
        """Return a lightweight liveness payload for Docker / local checks."""
        return {
            "status": "ok",
            "app": settings.app_name,
            "version": settings.app_version,
        }

    return application


app = create_app()
