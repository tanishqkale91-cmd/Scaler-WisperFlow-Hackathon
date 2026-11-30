from __future__ import annotations

from ..schemas import (
    AnalysisResponse,
    AnalyzeMessageRequest,
    AnalyzeMessageResponse,
    TranslationResponse,
)
from ..providers.base import AIProvider, ProviderError
from .verification import verify_extraction


def analyze_message(request: AnalyzeMessageRequest, provider: AIProvider) -> AnalyzeMessageResponse:
    mode = provider.mode
    simulated = provider.simulated
    if request.sourceLanguageCode == request.targetLanguageCode:
        translation = TranslationResponse(
            status="not_needed", text=None, targetLanguageCode=request.targetLanguageCode,
            provider=None, simulated=False, errorCode=None,
        )
    else:
        try:
            translated_text = provider.translate(request.text, request.sourceLanguageCode, request.targetLanguageCode)
            translation = TranslationResponse(
                status="done", text=translated_text, targetLanguageCode=request.targetLanguageCode,
                provider=mode, simulated=simulated, errorCode=None,
            )
        except ProviderError as error:
            translation = TranslationResponse(
                status="failed", text=None, targetLanguageCode=request.targetLanguageCode,
                provider=mode, simulated=simulated, errorCode=error.error_code,
            )
        except Exception:
            translation = TranslationResponse(
                status="failed", text=None, targetLanguageCode=request.targetLanguageCode,
                provider=mode, simulated=simulated, errorCode="ai_unavailable",
            )

    try:
        extracted = provider.extract(request.text, request.recentMessages, request.session.unit)
        verified = verify_extraction(extracted, request.text, request.session.unit)
        analysis = AnalysisResponse(
            status="done", provider=mode, simulated=simulated, events=verified.events,
            terms=verified.terms, clarifications=verified.clarifications, errorCode=None,
        )
    except ProviderError as error:
        analysis = AnalysisResponse(
            status="failed", provider=mode, simulated=simulated, events=[], terms=[],
            clarifications=[], errorCode=error.error_code,
        )
    except Exception:
        analysis = AnalysisResponse(
            status="failed", provider=mode, simulated=simulated, events=[], terms=[],
            clarifications=[], errorCode="ai_bad_response",
        )
    return AnalyzeMessageResponse(messageId=request.messageId, mode=mode, translation=translation, analysis=analysis)
