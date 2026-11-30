from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .languages import LANGUAGE_CODES

Speaker = Literal["buyer", "seller"]
EventType = Literal[
    "price_proposal", "acceptance", "rejection", "conditional_acceptance",
    "change_request", "question", "other",
]
TermKind = Literal["quality", "payment", "delivery", "discount", "condition", "other"]
ClarificationCode = Literal[
    "ambiguous_price_basis", "ambiguous_quantity", "unclear_acceptance",
    "unit_mismatch", "unclear_reference",
]
Confidence = Literal["low", "medium", "high"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)


class StartingPrice(StrictModel):
    amount: float = Field(ge=0, le=1_000_000_000_000)
    source: Speaker


class SessionContext(StrictModel):
    product: str = Field(min_length=1, max_length=60)
    quantity: float = Field(gt=0, le=1_000_000_000)
    unit: str = Field(min_length=1, max_length=32)
    startingPrice: StartingPrice | None = None


class RecentMessage(StrictModel):
    speaker: Speaker
    text: str = Field(min_length=1, max_length=500)
    languageCode: str

    @field_validator("text")
    @classmethod
    def text_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("text must not be blank")
        return value

    @field_validator("languageCode")
    @classmethod
    def supported_language(cls, value: str) -> str:
        if value not in LANGUAGE_CODES:
            raise ValueError("unsupported language code")
        return value


class AnalyzeMessageRequest(StrictModel):
    messageId: str = Field(min_length=1, max_length=128)
    speaker: Speaker
    text: str = Field(min_length=1, max_length=500)
    sourceLanguageCode: str
    targetLanguageCode: str
    session: SessionContext
    recentMessages: list[RecentMessage] = Field(default_factory=list, max_length=6)

    @field_validator("text")
    @classmethod
    def text_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("text must not be blank")
        return value

    @field_validator("sourceLanguageCode", "targetLanguageCode")
    @classmethod
    def supported_language(cls, value: str) -> str:
        if value not in LANGUAGE_CODES:
            raise ValueError("unsupported language code")
        return value


class AnalysisEvent(StrictModel):
    type: EventType
    amount: float | None = Field(default=None)
    unit: str | None = Field(default=None, max_length=32)
    evidence: str = Field(min_length=1, max_length=500)
    verified: bool = False
    confidence: Confidence = "medium"


class AnalysisTerm(StrictModel):
    kind: TermKind
    evidence: str = Field(min_length=1, max_length=500)
    verified: bool = False


class ExtractionPayload(StrictModel):
    events: list[AnalysisEvent] = Field(default_factory=list, max_length=20)
    terms: list[AnalysisTerm] = Field(default_factory=list, max_length=20)
    clarifications: list[ClarificationCode] = Field(default_factory=list, max_length=20)


class TranslationResponse(StrictModel):
    status: Literal["done", "not_needed", "failed"]
    text: str | None
    targetLanguageCode: str
    provider: Literal["sarvam", "demo"] | None
    simulated: bool
    errorCode: str | None


class AnalysisResponse(StrictModel):
    status: Literal["done", "unavailable", "failed"]
    provider: Literal["sarvam", "demo"] | None
    simulated: bool
    events: list[AnalysisEvent]
    terms: list[AnalysisTerm]
    clarifications: list[ClarificationCode]
    errorCode: str | None


class AnalyzeMessageResponse(StrictModel):
    messageId: str
    mode: Literal["sarvam", "demo"]
    translation: TranslationResponse
    analysis: AnalysisResponse


class HealthResponse(StrictModel):
    status: Literal["ok"] = "ok"
    mode: Literal["sarvam", "demo"]
    translateModel: str
    chatModel: str


class TranslateTextItem(StrictModel):
    id: str = Field(min_length=1, max_length=64)
    text: str = Field(min_length=1, max_length=300)

    @field_validator("text")
    @classmethod
    def text_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("text must not be blank")
        return value


class TranslateTextRequest(StrictModel):
    items: list[TranslateTextItem] = Field(min_length=1, max_length=6)
    sourceLanguageCode: str
    targetLanguageCode: str

    @field_validator("sourceLanguageCode", "targetLanguageCode")
    @classmethod
    def supported_language(cls, value: str) -> str:
        if value not in LANGUAGE_CODES:
            raise ValueError("unsupported language code")
        return value


class TranslatedTextItem(StrictModel):
    id: str
    status: Literal["done", "not_needed", "failed"]
    text: str | None
    simulated: bool
    provider: Literal["sarvam", "demo"] | None
    errorCode: str | None


class TranslateTextResponse(StrictModel):
    mode: Literal["sarvam", "demo"]
    items: list[TranslatedTextItem]
