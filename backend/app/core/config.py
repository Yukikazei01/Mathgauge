"""Application settings loaded from environment variables / .env."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration for database connectivity and app metadata."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "MathGauge"
    app_version: str = "0.1.0"
    debug: bool = False
    database_url: str = "postgresql+asyncpg://mathgauge:mathgauge@localhost:5432/mathgauge"

    # Default number of items auto-pulled into a new quiz room.
    default_quiz_item_count: int = 5
    # Absolute tolerance for floating-point numerical comparison.
    numerical_abs_tolerance: float = 0.01

    # AI tier: "heuristic" boots without downloading weights; "transformers" loads HF/SBERT.
    ai_mode: str = "heuristic"
    reasoning_model_name: str = "xlm-roberta-base"
    embedding_model_name: str = "paraphrase-multilingual-mpnet-base-v2"
    # Cosine similarity floor for misconception tagging (distance = 1 - similarity).
    misconception_similarity_threshold: float = 0.70

    # Competency engine: look back over the most recent N responses per learner.
    competency_window_n: int = 20
    # Recurring misconception flag threshold (count within the window).
    recurring_misconception_min_count: int = 2

    # Comma-separated browser origins allowed to call the API.
    cors_origins: str = (
        "http://localhost:3847,http://127.0.0.1:3847,http://localhost:3000,http://127.0.0.1:3000"
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse CORS origins into a clean list."""
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return a process-wide cached Settings instance."""
    return Settings()
