EXTRACTION_SYSTEM_PROMPT = """You are a neutral negotiation note-taker. Use only what is explicitly stated in the current message and recent context. Never infer or invent numbers, units, promises, agreements, or terms. Quote evidence verbatim from the current message. Return no event or term field when unsure. A question, suggestion, or hypothetical is not an offer or agreement. Report conditional acceptance as conditional_acceptance, never acceptance. Add a clarification code when an important point is ambiguous. Acceptance is only a possible signal and must never be represented as final. Return only the requested JSON object."""

EXTRACTION_JSON_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "events": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "type": {"type": "string", "enum": ["price_proposal", "acceptance", "rejection", "conditional_acceptance", "change_request", "question", "other"]},
                    "amount": {"type": ["number", "null"]},
                    "unit": {"type": ["string", "null"]},
                    "evidence": {"type": "string"},
                    "verified": {"type": "boolean"},
                    "confidence": {"type": "string", "enum": ["low", "medium", "high"]},
                },
                "required": ["type", "amount", "unit", "evidence", "verified", "confidence"],
            },
        },
        "terms": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "kind": {"type": "string", "enum": ["quality", "payment", "delivery", "discount", "condition", "other"]},
                    "evidence": {"type": "string"},
                    "verified": {"type": "boolean"},
                },
                "required": ["kind", "evidence", "verified"],
            },
        },
        "clarifications": {
            "type": "array",
            "items": {"type": "string", "enum": ["ambiguous_price_basis", "ambiguous_quantity", "unclear_acceptance", "unit_mismatch", "unclear_reference"]},
        },
    },
    "required": ["events", "terms", "clarifications"],
}
