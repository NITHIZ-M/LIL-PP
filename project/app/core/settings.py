"""Application settings, `.env` loading, and mode definitions."""

from dataclasses import dataclass, field
from enum import Enum
from functools import lru_cache
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
APP_DIR = BASE_DIR / "app"

_PLACEHOLDER_API_KEYS = {"", "your_api_key_here", "changeme"}


class VisionMode(str, Enum):
    """Supported vision assistance operating modes."""

    NAVIGATION = "navigation"
    OBJECT = "object"
    ENVIRONMENT = "environment"
    ROAD_SIGN = "road_sign"
    OCR = "ocr"


def _parse_bool(value: str | None, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_csv(value: str | None, default: list[str]) -> list[str]:
    if not value:
        return default
    items = [item.strip() for item in value.split(",") if item.strip()]
    return items or default


@dataclass(frozen=True)
class Settings:
    """Runtime settings loaded from environment variables and `.env`."""

    app_name: str = "Sensory Steps"
    host: str = "127.0.0.1"
    port: int = 8000
    debug: bool = True
    is_vercel: bool = False
    trust_proxy: bool = False
    expose_api_docs: bool = True
    allow_remote_shutdown: bool = False
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    tesseract_cmd: str = ""
    cors_origins: list[str] = field(default_factory=lambda: ["*"])
    max_concurrent_tasks: int = 4
    queue_acquire_timeout_seconds: float = 2.0
    task_timeout_seconds: float = 25.0
    rate_limit_requests: int = 90
    rate_limit_window_seconds: int = 60
    heavy_rate_limit_requests: int = 25
    heavy_rate_limit_window_seconds: int = 60
    daily_usage_limit: int = 500

    @classmethod
    def from_env(cls) -> "Settings":
        """Load `.env` from the repository root and construct `Settings`."""
        load_dotenv(BASE_DIR / ".env")

        is_vercel = os.getenv("VERCEL") == "1" or bool(os.getenv("VERCEL_ENV"))
        default_debug = not is_vercel
        debug = _parse_bool(os.getenv("APP_DEBUG"), default_debug)

        raw_key = os.getenv("GEMINI_API_KEY", "").strip()
        api_key = "" if raw_key.lower() in _PLACEHOLDER_API_KEYS else raw_key

        return cls(
            app_name=os.getenv("APP_NAME", "Sensory Steps").strip(),
            host=os.getenv("APP_HOST", "127.0.0.1").strip(),
            port=int(os.getenv("APP_PORT", "8000")),
            debug=debug,
            is_vercel=is_vercel,
            trust_proxy=_parse_bool(os.getenv("TRUST_PROXY"), is_vercel),
            expose_api_docs=_parse_bool(os.getenv("EXPOSE_API_DOCS"), debug),
            allow_remote_shutdown=_parse_bool(os.getenv("ALLOW_REMOTE_SHUTDOWN"), False),
            gemini_api_key=api_key,
            gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip(),
            tesseract_cmd=os.getenv("TESSERACT_CMD", "").strip(),
            cors_origins=_parse_csv(os.getenv("CORS_ORIGINS"), ["*"]),
            max_concurrent_tasks=max(1, int(os.getenv("MAX_CONCURRENT_TASKS", "4"))),
            queue_acquire_timeout_seconds=max(
                0.1, float(os.getenv("QUEUE_ACQUIRE_TIMEOUT_SECONDS", "2.0"))
            ),
            task_timeout_seconds=max(1.0, float(os.getenv("TASK_TIMEOUT_SECONDS", "25.0"))),
            rate_limit_requests=max(10, int(os.getenv("RATE_LIMIT_REQUESTS", "90"))),
            rate_limit_window_seconds=max(1, int(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "60"))),
            heavy_rate_limit_requests=max(5, int(os.getenv("HEAVY_RATE_LIMIT_REQUESTS", "25"))),
            heavy_rate_limit_window_seconds=max(
                1, int(os.getenv("HEAVY_RATE_LIMIT_WINDOW_SECONDS", "60"))
            ),
            daily_usage_limit=max(20, int(os.getenv("DAILY_USAGE_LIMIT", "500"))),
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings.from_env()
