from typing import Any

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel


class ErrorBody(BaseModel):
    error: str
    detail: str
    code: str
    meta: dict[str, Any] | None = None


class AppError(HTTPException):
    def __init__(
        self,
        status_code: int,
        error: str,
        detail: str,
        code: str,
        meta: dict[str, Any] | None = None,
    ) -> None:
        self.error = error
        self.code = code
        self.meta = meta
        super().__init__(status_code=status_code, detail=detail)


async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
    body = ErrorBody(error=exc.error, detail=str(exc.detail), code=exc.code, meta=exc.meta)
    return JSONResponse(status_code=exc.status_code, content=body.model_dump())


async def unhandled_error_handler(_: Request, exc: Exception) -> JSONResponse:
    body = ErrorBody(
        error="internal_server_error",
        detail="An unexpected error occurred.",
        code="INTERNAL_ERROR",
        meta={"exception": type(exc).__name__},
    )
    return JSONResponse(status_code=500, content=body.model_dump())
