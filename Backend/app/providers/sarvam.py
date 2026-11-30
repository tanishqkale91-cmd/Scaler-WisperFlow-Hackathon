from __future__ import annotations

import json
import re
import time
from typing import Any

import httpx
from pydantic import ValidationError

from ..config import Settings
from ..prompts.extraction import EXTRACTION_JSON_SCHEMA, EXTRACTION_SYSTEM_PROMPT
from ..schemas import ExtractionPayload, RecentMessage
from .base import AIProvider, ProviderError


class SarvamProvider(AIProvider):
    mode = "sarvam"
    simulated = False

    def __init__(self, settings: Settings, transport: httpx.BaseTransport | None = None):
        self.settings = settings
        self._client = httpx.Client(timeout=settings.request_timeout_seconds, transport=transport)

    def translate(self, text: str, source_language_code: str, target_language_code: str) -> str:
        payload = self._post("/translate", {
            "input": text,
            "source_language_code": source_language_code,
            "target_language_code": target_language_code,
            "model": self.settings.translate_model,
            "mode": self.settings.translate_mode,
            "numerals_format": "international",
        })
        translated = payload.get("translated_text") if isinstance(payload, dict) else None
        if not isinstance(translated, str) or not translated.strip():
            raise ProviderError("ai_bad_response")
        return translated

    def extract(self, text: str, recent_messages: list[RecentMessage], session_unit: str) -> ExtractionPayload:
        context = [message.model_dump() for message in recent_messages[-6:]]
        user_payload = {"message": text, "session_unit": session_unit, "recent_messages": context}
        response = self._post("/v1/chat/completions", {
            "model": self.settings.chat_model,
            "messages": [
                {"role": "system", "content": EXTRACTION_SYSTEM_PROMPT},
                {"role": "user", "content": json.dumps(user_payload, ensure_ascii=False)},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "negotiation_analysis", "strict": True, "schema": EXTRACTION_JSON_SCHEMA},
            },
        })
        content: Any = None
        try:
            content = response["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError):
            raise ProviderError("ai_bad_response") from None
        if not isinstance(content, str):
            raise ProviderError("ai_bad_response")
        try:
            parsed = json.loads(content)
        except json.JSONDecodeError:
            fenced = re.fullmatch(r"\s*```(?:json)?\s*(.*?)\s*```\s*", content, flags=re.DOTALL | re.IGNORECASE)
            if fenced is None:
                raise ProviderError("ai_bad_response") from None
            try:
                parsed = json.loads(fenced.group(1))
            except json.JSONDecodeError:
                raise ProviderError("ai_bad_response") from None
        try:
            return ExtractionPayload.model_validate(parsed)
        except ValidationError:
            raise ProviderError("ai_bad_response") from None

    def _post(self, path: str, body: dict[str, Any]) -> dict[str, Any]:
        headers = {"api-subscription-key": self.settings.api_key, "Content-Type": "application/json"}
        for attempt in range(2):
            try:
                response = self._client.post(f"{self.settings.base_url}{path}", headers=headers, json=body)
            except httpx.TimeoutException:
                raise ProviderError("timeout") from None
            except httpx.RequestError:
                raise ProviderError("ai_unavailable") from None
            if response.status_code == 429 or response.status_code >= 500:
                if attempt == 0:
                    time.sleep(self.settings.retry_backoff_seconds)
                    continue
                if response.status_code == 429:
                    raise ProviderError("ai_rate_limited")
                raise ProviderError("ai_unavailable")
            if response.status_code in (401, 403):
                raise ProviderError("ai_auth_error")
            if response.status_code < 200 or response.status_code >= 300:
                raise ProviderError("ai_bad_response")
            try:
                payload = response.json()
            except (ValueError, json.JSONDecodeError):
                raise ProviderError("ai_bad_response") from None
            if not isinstance(payload, dict):
                raise ProviderError("ai_bad_response")
            return payload
        raise ProviderError("ai_unavailable")

    def close(self) -> None:
        self._client.close()
