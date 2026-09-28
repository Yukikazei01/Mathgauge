"""Application settings loaded from environment / .env."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration for API, database, AI mode, and scoring thresholds."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "MathGauge"
    app_version: str = "0.1.0"
    api_prefix: str = "/api/v1"
    debug: bool = True

    # Use SQLite for local demo; set DATABASE_URL to PostgreSQL for Docker/production.
    database_url: str = "sqlite+aiosqlite:///./mathgauge.db"

    # Cosine similarity threshold for misconception tagging
    misconception_similarity_threshold: float = 0.62

    # Numerical tolerance for non-integer answers (relative)
    numerical_relative_tolerance: float = 0.02
    numerical_absolute_tolerance: float = 0.01

    # AI mode: "heuristic" (default, no heavy models) or "transformers"
    ai_mode: str = "heuristic"
    cors_origins: str = "http://localhost:3847,http://127.0.0.1:3847,http://localhost:3000"

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_postgres(self) -> bool:
        """True when DATABASE_URL points at PostgreSQL (pgvector-capable)."""
        return self.database_url.startswith("postgresql")


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings singleton for the process lifetime."""
    return Settings()
