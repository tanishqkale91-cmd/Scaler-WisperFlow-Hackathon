from typing import Optional, Literal
from pydantic import BaseModel, Field


Intent = Literal[
    "purchase_request",
    "offer",
    "counteroffer",
    "acceptance",
    "rejection",
    "clarification",
    "other"
]


class NegotiationAnalysis(BaseModel):
    intent: Intent = "other"

    product: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None

    price: Optional[float] = None
    currency: Optional[str] = "INR"

    offer_type: Optional[
        Literal["buyer", "seller"]
    ] = None

    payment_terms: Optional[str] = None
    delivery_terms: Optional[str] = None

    explicitly_accepts: bool = False

    clarification_required: bool = False
    clarification_question: Optional[str] = None

    confidence: float = Field(
        default=0.0,
        ge=0.0,
        le=1.0
    )


class ProcessMessageRequest(BaseModel):
    session_id: str
    text: str

    speaker: Literal["buyer", "seller"]

    source_language: str
    target_language: str


class ProcessMessageResponse(BaseModel):
    original_text: str
    translated_text: str

    analysis: NegotiationAnalysis

    deal: dict

    mode: Literal["live", "demo"]


class DealState(BaseModel):
    product: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None

    buyer_offer: Optional[float] = None
    seller_offer: Optional[float] = None

    agreed_price: Optional[float] = None

    payment_terms: Optional[str] = None
    delivery_terms: Optional[str] = None

    buyer_confirmed: bool = False
    seller_confirmed: bool = False

    status: Literal[
        "ongoing",
        "pending_confirmation",
        "confirmed"
    ] = "ongoing"