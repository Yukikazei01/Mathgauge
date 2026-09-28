"""Versioned API routers."""

from fastapi import APIRouter

from app.api.v1 import assessments, quizzes, teachers

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(quizzes.router)
api_router.include_router(assessments.router)
api_router.include_router(teachers.router)
