from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Mapping


BACKEND_ROOT = Path(__file__).resolve().parents[1]


def load_env_file(path: Path = BACKEND_ROOT / ".env") -> None:
    """Load simple KEY=VALUE lines without overriding process environment values."""
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except FileNotFoundError:
        return
    for raw_line in lines:
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        name = name.strip()
        value = value.strip().strip("\"'")
        if name and name not in os.environ:
            os.environ[name] = value


load_env_file()


@dataclass(frozen=True)
class Settings:
    api_key: str = ""
    ai_provider: str = ""
    base_url: str = "https://api.sarvam.ai"
    translate_model: str = "mayura:v1"
    translate_mode: str = "formal"
    chat_model: str = "sarvam-105b"
    allowed_origins: tuple[str, ...] = ("http://localhost:5173",)
    request_timeout_seconds: float = 15.0
    retry_backoff_seconds: float = 0.25

    @property
    def mode(self) -> str:
        if self.ai_provider.strip().lower() == "demo" or not self.api_key.strip():
            return "demo"
        return "sarvam"


def get_settings(env: Mapping[str, str] | None = None) -> Settings:
    values = os.environ if env is None else env
    origins = tuple(item.strip() for item in values.get("ALLOWED_ORIGINS", "http://localhost:5173").split(",") if item.strip())
    try:
        timeout = float(values.get("REQUEST_TIMEOUT_SECONDS", "15"))
    except ValueError:
        timeout = 15.0
    return Settings(
        api_key=values.get("SARVAM_API_KEY", ""),
        ai_provider=values.get("AI_PROVIDER", ""),
        base_url=values.get("SARVAM_BASE_URL", "https://api.sarvam.ai").rstrip("/"),
        translate_model=values.get("SARVAM_TRANSLATE_MODEL", "mayura:v1"),
        translate_mode=values.get("SARVAM_TRANSLATE_MODE", "formal"),
        chat_model=values.get("SARVAM_CHAT_MODEL", "sarvam-105b"),
        allowed_origins=origins,
        request_timeout_seconds=max(0.1, timeout),
    )


def create_provider(settings: Settings | None = None):
    """The sole provider-selection point; Sarvam is never replaced after a failure."""
    selected = settings or get_settings()
    if selected.mode == "sarvam":
        from .providers.sarvam import SarvamProvider

        return SarvamProvider(selected)
    from .providers.demo import DemoProvider

    return DemoProvider()
