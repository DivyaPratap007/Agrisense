from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "AgriSense API"
    api_prefix: str = "/api"
    environment: str = "development"
    database_url: str = Field(
        default="postgresql+psycopg://agrisense:agrisense@localhost:5432/agrisense",
        alias="DATABASE_URL",
    )
    jwt_secret_key: str = Field(default="change-me-in-production", alias="JWT_SECRET_KEY")
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24
    cookie_name: str = "agrisense_access_token"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    anthropic_api_key: str = Field(default="your_key_here", alias="ANTHROPIC_API_KEY")
    backend_dir: Path = Path(__file__).resolve().parents[2]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def artifact_dir(self) -> Path:
        return self.backend_dir / "artifacts"

    @property
    def model_dir(self) -> Path:
        return self.artifact_dir / "models"

    @property
    def data_dir(self) -> Path:
        return self.artifact_dir / "data"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
