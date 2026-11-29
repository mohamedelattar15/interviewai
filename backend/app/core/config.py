from functools import lru_cache
from pathlib import Path

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    app_env: str = "development"
    local_no_auth: bool = False
    database_url: str = "postgresql+asyncpg://interviewai:local_dev_only_change_me@localhost:5434/interviewai"
    auth_secret_key: str = "local-development-secret-change-before-deployment"
    frontend_url: str = "http://localhost:3000"
    cookie_secure: bool = False
    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com"
    llm_model_fast: str = "deepseek-flash"
    llm_timeout_seconds: float = 25.0
    cv_storage_dir: Path = PROJECT_ROOT / "backend" / "private_uploads"
    cv_max_bytes: int = 5 * 1024 * 1024
    max_sessions_per_day: int = 10
    max_answers_per_session: int = 20
    answer_max_chars: int = 5000
    interview_start_timeout_seconds: float = 90.0
    auth_rate_limit_per_minute: int = 10
    session_rate_limit_per_minute: int = 6

    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_deployment_security(self) -> "Settings":
        if self.app_env != "development":
            if len(self.auth_secret_key) < 32 or "replace_" in self.auth_secret_key:
                raise ValueError("Set a high-entropy AUTH_SECRET_KEY outside development.")
            if not self.cookie_secure:
                raise ValueError("COOKIE_SECURE must be true outside development.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
