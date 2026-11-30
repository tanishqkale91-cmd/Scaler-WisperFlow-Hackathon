from __future__ import annotations

import json
import logging
import time
from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import Settings, create_provider, get_settings
from .providers.base import AIProvider, ProviderError
from .schemas import AnalyzeMessageRequest, AnalyzeMessageResponse, HealthResponse, TranslateTextRequest, TranslateTextResponse, TranslatedTextItem
from .services.analysis import analyze_message

logger = logging.getLogger("bhashini.api")
MAX_REQUEST_BYTES = 16_384


class RequestBodyLimitMiddleware:
    def __init__(self, app: Any, max_bytes: int = MAX_REQUEST_BYTES):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
        if scope.get("type") != "http" or scope.get("path") not in ("/api/analyze-message", "/api/translate-text"):
            await self.app(scope, receive, send)
            return

        chunks: list[bytes] = []
        size = 0
        disconnected = False
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                disconnected = True
                break
            chunk = message.get("body", b"")
            size += len(chunk)
            if size > self.max_bytes:
                body = json.dumps({"detail": "Request body too large"}).encode("utf-8")
                await send({"type": "http.response.start", "status": 413, "headers": [(b"content-type", b"application/json")]})
                await send({"type": "http.response.body", "body": body})
                return
            chunks.append(chunk)
            if not message.get("more_body", False):
                break

        if disconnected:
            return
        body = b"".join(chunks)
        replayed = False

        async def replay_receive() -> dict[str, Any]:
            nonlocal replayed
            if replayed:
                return {"type": "http.disconnect"}
            replayed = True
            return {"type": "http.request", "body": body, "more_body": False}

        await self.app(scope, replay_receive, send)


def create_app(settings: Settings | None = None, provider: AIProvider | None = None) -> FastAPI:
    selected = settings or get_settings()
    selected_provider = provider or create_provider(selected)
    app = FastAPI(title="BHASHINI Negotiation Intelligence API", version="4.0.0")
    app.state.settings = selected
    app.state.provider = selected_provider
    app.add_middleware(RequestBodyLimitMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(selected.allowed_origins),
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

    @app.get("/api/health", response_model=HealthResponse)
    def health(request: Request) -> HealthResponse:
        config: Settings = request.app.state.settings
        return HealthResponse(mode=config.mode, translateModel=config.translate_model, chatModel=config.chat_model)

    @app.post("/api/analyze-message", response_model=AnalyzeMessageResponse)
    def analyze(request_body: AnalyzeMessageRequest, request: Request) -> AnalyzeMessageResponse:
        started = time.perf_counter()
        result = analyze_message(request_body, request.app.state.provider)
        logger.info(
            "analysis_complete message_id=%s mode=%s translation_status=%s analysis_status=%s elapsed_ms=%d",
            request_body.messageId,
            result.mode,
            result.translation.status,
            result.analysis.status,
            round((time.perf_counter() - started) * 1000),
        )
        return result

    @app.post("/api/translate-text", response_model=TranslateTextResponse)
    def translate_text(request_body: TranslateTextRequest, request: Request) -> TranslateTextResponse:
        provider: AIProvider = request.app.state.provider
        results: list[TranslatedTextItem] = []
        for item in request_body.items:
            if request_body.sourceLanguageCode == request_body.targetLanguageCode:
                results.append(TranslatedTextItem(id=item.id, status="not_needed", text=None, simulated=False, provider=None, errorCode=None))
                continue
            try:
                translated = provider.translate(item.text, request_body.sourceLanguageCode, request_body.targetLanguageCode)
                results.append(TranslatedTextItem(id=item.id, status="done", text=translated, simulated=provider.simulated, provider=provider.mode, errorCode=None))
            except ProviderError as error:
                results.append(TranslatedTextItem(id=item.id, status="failed", text=None, simulated=provider.simulated, provider=provider.mode, errorCode=error.error_code))
            except Exception:
                results.append(TranslatedTextItem(id=item.id, status="failed", text=None, simulated=provider.simulated, provider=provider.mode, errorCode="ai_unavailable"))
        return TranslateTextResponse(mode=provider.mode, items=results)

    return app


app = create_app()
