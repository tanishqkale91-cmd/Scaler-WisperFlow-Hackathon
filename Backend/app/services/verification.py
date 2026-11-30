from __future__ import annotations

import re
import unicodedata
from decimal import Decimal, InvalidOperation

from ..schemas import AnalysisEvent, AnalysisTerm, ExtractionPayload

_DIGIT_TRANSLATION = str.maketrans(
    "०१२३४५६७८९০১২৩৪৫৬৭৮৯௦௧௨௩௪௫௬௭௮௯౦౧౨౩౪౫౬౭౮౯",
    "0123456789012345678901234567890123456789",
)
_NUMBER_PATTERN = re.compile(r"(?<!\w)\d+(?:[.,]\d+)*(?!\w)")
MAX_REASONABLE_AMOUNT = Decimal("1000000000000")


def normalize_evidence(value: str) -> str:
    normalized = unicodedata.normalize("NFC", value)
    return " ".join(normalized.split())


def _number_values(text: str) -> set[Decimal]:
    ascii_text = unicodedata.normalize("NFC", text).translate(_DIGIT_TRANSLATION)
    results: set[Decimal] = set()
    for token in _NUMBER_PATTERN.findall(ascii_text):
        candidates = {token.replace(",", "")}
        if token.count(",") == 1 and "." not in token:
            candidates.add(token.replace(",", "."))
        for candidate in candidates:
            try:
                results.add(Decimal(candidate))
            except InvalidOperation:
                continue
    return results


def _verified_evidence(evidence: str, original_text: str) -> bool:
    return bool(evidence.strip()) and normalize_evidence(evidence) in normalize_evidence(original_text)


def verify_extraction(payload: ExtractionPayload, original_text: str, session_unit: str) -> ExtractionPayload:
    checked_events: list[AnalysisEvent] = []
    clarifications = list(payload.clarifications)
    source_numbers = _number_values(original_text)
    for event in payload.events:
        if event.amount is not None:
            try:
                amount = Decimal(str(event.amount))
            except InvalidOperation:
                continue
            if not amount.is_finite() or amount < 0 or amount > MAX_REASONABLE_AMOUNT:
                continue
        verified = _verified_evidence(event.evidence, original_text)
        if event.amount is not None:
            verified = verified and Decimal(str(event.amount)).normalize() in {number.normalize() for number in source_numbers}
        if event.unit and event.unit.casefold() != session_unit.casefold() and "unit_mismatch" not in clarifications:
            clarifications.append("unit_mismatch")
        checked_events.append(event.model_copy(update={"verified": verified}))

    checked_terms = [
        term.model_copy(update={"verified": _verified_evidence(term.evidence, original_text)})
        for term in payload.terms
    ]
    return ExtractionPayload(events=checked_events, terms=checked_terms, clarifications=clarifications)
