"""Standard JSON API error types and FastAPI exception handlers."""

from typing import Any

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel


class ErrorBody(BaseModel):
    """Stable error payload returned to API clients."""

    error: str
    detail: str
    code: str
    meta: dict[str, Any] | None = None


class AppError(HTTPException):
    """Domain error carrying HTTP status, machine code, and optional metadata."""

    def __init__(
        self,
        status_code: int,
        error: str,
        detail: str,
        code: str,
        meta: dict[str, Any] | None = None,
    ) -> None:
        """Store structured fields then delegate to FastAPI HTTPException."""
        self.error = error
        self.code = code
        self.meta = meta
        super().__init__(status_code=status_code, detail=detail)


async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
    """Serialize AppError into the standard JSON error body."""
    body = ErrorBody(error=exc.error, detail=str(exc.detail), code=exc.code, meta=exc.meta)
    return JSONResponse(status_code=exc.status_code, content=body.model_dump())
