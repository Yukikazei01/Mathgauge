"""FastAPI application entrypoint for MathGauge quiz APIs."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.errors import AppError, app_error_handler
from app.db.seed import seed_demo_data
from app.db.session import AsyncSessionLocal, Base, engine
import app.models  # noqa: F401 — register ORM mappers


async def init_db() -> None:
    """Ensure pgvector is available and create all mapped tables."""
    async with engine.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        await conn.run_sync(Base.metadata.create_all)


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Boot schema, seed demo teacher/items, then dispose engine on shutdown."""
    await init_db()
    async with AsyncSessionLocal() as session:
        await seed_demo_data(session)
        await session.commit()
    yield
    await engine.dispose()


def create_app() -> FastAPI:
    """Build the FastAPI app with quiz create/join/submit routes."""
    settings = get_settings()
    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "MathGauge API: Quizizz-style room codes, dual-input submissions, "
            "and numerical verification for Grades 4–6."
        ),
        lifespan=lifespan,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    application.add_exception_handler(AppError, app_error_handler)
    application.include_router(api_router)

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
