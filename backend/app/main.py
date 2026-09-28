"""FastAPI application factory and lifespan bootstrapping."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import get_settings
from app.core.errors import AppError, app_error_handler, unhandled_error_handler
from app.db.seed import seed_if_empty
from app.db.session import AsyncSessionLocal, Base, engine
import app.models  # noqa: F401 — register models


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Create tables, seed demo curriculum data, then dispose the engine on shutdown."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as session:
        await seed_if_empty(session)
        await session.commit()
    yield
    await engine.dispose()


def create_app() -> FastAPI:
    """Build the MathGauge API with CORS, error handlers, and versioned routes."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "AI-assisted diagnostic assessment for Philippine public elementary learners "
            "(Grades 4–6). Dual-input evaluation: numerical answer + typed explanation."
        ),
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(Exception, unhandled_error_handler)
    app.include_router(api_router, prefix=settings.api_prefix)
    return app


app = create_app()
