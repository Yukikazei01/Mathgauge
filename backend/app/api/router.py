from fastapi import APIRouter

from app.api.routers import assessment

api_router = APIRouter()
api_router.include_router(assessment.router, tags=["assessment"])
