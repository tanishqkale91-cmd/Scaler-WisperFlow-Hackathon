from __future__ import annotations

import re
import unicodedata
from decimal import Decimal, InvalidOperation

from ..schemas import AnalysisEvent, AnalysisTerm, ExtractionPayload, RecentMessage
from .base import AIProvider, ProviderError


def normalize_phrase(text: str) -> str:
    value = " ".join(unicodedata.normalize("NFC", text).casefold().split())
    return value.strip(" .!?।,;:")


SEMANTICS: dict[str, dict[str, str]] = {
    "greeting": {"en-IN": "Hello.", "hi-IN": "नमस्ते।", "mr-IN": "नमस्कार.", "bn-IN": "নমস্কার।", "ta-IN": "வணக்கம்.", "te-IN": "నమస్కారం."},
    "ask_price": {"en-IN": "How much does it cost?", "hi-IN": "इसकी कीमत कितनी है?", "mr-IN": "याची किंमत किती आहे?", "bn-IN": "এটার দাম কত?", "ta-IN": "இதன் விலை என்ன?", "te-IN": "దీని ధర ఎంత?"},
    "discount": {"en-IN": "Can you give a discount?", "hi-IN": "क्या आप छूट दे सकते हैं?", "mr-IN": "तुम्ही सूट देऊ शकता का?", "bn-IN": "আপনি কি ছাড় দিতে পারেন?", "ta-IN": "தள்ளுபடி தர முடியுமா?", "te-IN": "మీరు తగ్గింపు ఇవ్వగలరా?"},
    "acceptance": {"en-IN": "I accept.", "hi-IN": "मैं स्वीकार करता हूँ।", "mr-IN": "मी मान्य करतो.", "bn-IN": "আমি রাজি।", "ta-IN": "நான் ஏற்கிறேன்.", "te-IN": "నేను అంగీకరిస్తున్నాను."},
    "rejection": {"en-IN": "I cannot accept.", "hi-IN": "मैं स्वीकार नहीं कर सकता।", "mr-IN": "मी स्वीकारू शकत नाही.", "bn-IN": "আমি মেনে নিতে পারি না।", "ta-IN": "என்னால் ஏற்க முடியாது.", "te-IN": "నేను అంగీకరించలేను."},
    "repeat": {"en-IN": "Please repeat.", "hi-IN": "कृपया दोहराएँ।", "mr-IN": "कृपया पुन्हा सांगा.", "bn-IN": "দয়া করে আবার বলুন।", "ta-IN": "மீண்டும் சொல்லுங்கள்.", "te-IN": "దయచేసి మళ్లీ చెప్పండి."},
    "quality": {"en-IN": "The onions must be good quality.", "hi-IN": "प्याज़ अच्छी गुणवत्ता के होने चाहिए।", "mr-IN": "कांदे चांगल्या दर्जाचे असावेत.", "bn-IN": "পেঁয়াজ ভালো মানের হতে হবে।", "ta-IN": "வெங்காயம் நல்ல தரமாக இருக்க வேண்டும்.", "te-IN": "ఉల్లిపాయలు మంచి నాణ్యతగా ఉండాలి."},
    "conditional_acceptance": {"en-IN": "I can accept if the onions are good quality.", "hi-IN": "प्याज़ अच्छी गुणवत्ता के हों तो मैं मान सकता हूँ।", "mr-IN": "कांदे चांगल्या दर्जाचे असतील तर मी मान्य करू शकतो.", "bn-IN": "পেঁয়াজ ভালো মানের হলে আমি রাজি হতে পারি।", "ta-IN": "வெங்காயம் நல்ல தரமாக இருந்தால் நான் ஏற்கலாம்.", "te-IN": "ఉల్లిపాయలు మంచి నాణ్యతగా ఉంటే నేను అంగీకరించగలను."},
    "price_offer": {"en-IN": "I offer {number} rupees per kg.", "hi-IN": "मैं {number} रुपये प्रति किलो देता हूँ।", "mr-IN": "मी प्रति किलो {number} रुपये देतो.", "bn-IN": "আমি প্রতি কেজি {number} টাকা দিচ্ছি।", "ta-IN": "நான் கிலோவுக்கு {number} ரூபாய் தருகிறேன்.", "te-IN": "నేను కిలోకు {number} రూపాయలు ఇస్తాను."},
}

PHRASE_TO_SEMANTIC: dict[str, dict[str, str]] = {
    language: {normalize_phrase(phrase): semantic for semantic, translations in SEMANTICS.items() for code, phrase in translations.items() if code == language and "{number}" not in phrase}
    for language in SEMANTICS["greeting"]
}

PRICE_INPUTS = {language: phrase for language, phrase in SEMANTICS["price_offer"].items()}
PRICE_TERMS = {
    "en-IN": ("rupee", "rupees", "₹", "rs", "price", "offer"),
    "hi-IN": ("रुपये", "रुपया", "₹", "कीमत", "मूल्य", "देता"),
    "mr-IN": ("रुपये", "₹", "किंमत", "दर", "देऊ"),
    "bn-IN": ("টাকা", "₹", "দাম", "দিচ্ছি"),
    "ta-IN": ("ரூபாய்", "₹", "விலை", "தருகிறேன்"),
    "te-IN": ("రూపాయ", "₹", "ధర", "ఇస్తాను"),
}
ACCEPT_TERMS = ("accept", "acceptance", "मान्य", "स्वीकार", "রাজি", "মেনে নিতে", "ஏற்க", "அங்கீகரி")
REJECT_TERMS = ("cannot accept", "reject", "नहीं मान", "स्वीकार नहीं", "முடியாது", "மறுக்க", "అంగీకరించలేను", "మానుకో")
CONDITION_TERMS = (" if ", "unless", " अगर ", "यदि", "तर", " হলে", " இருந்தால்", " ఉంటే")
QUALITY_TERMS = ("quality", "दर्जे", "गुणवत्ता", "মানের", "தரமாக", "నాణ్యత")
PRICE_WORDS = {"en-IN": "rupees", "hi-IN": "रुपये", "mr-IN": "रुपये", "bn-IN": "টাকা", "ta-IN": "ரூபாய்", "te-IN": "రూపాయలు"}


def _ascii_digits(text: str) -> str:
    groups = (
        ("०१२३४५६७८९", "0123456789"),
        ("০১২৩৪৫৬৭৮৯", "0123456789"),
        ("௦௧௨௩௪௫௬௭௮௯", "0123456789"),
        ("౦౧౨౩౪౫౬౭౮౯", "0123456789"),
    )
    for source, target in groups:
        text = text.translate(str.maketrans(source, target))
    return text


class DemoProvider(AIProvider):
    mode = "demo"
    simulated = True

    def translate(self, text: str, source_language_code: str, target_language_code: str) -> str:
        normalized = normalize_phrase(text)
        semantic = PHRASE_TO_SEMANTIC.get(source_language_code, {}).get(normalized)
        number: str | None = None
        if semantic is None:
            source_template = PRICE_INPUTS.get(source_language_code, "")
            prefix, suffix = source_template.split("{number}")
            pattern = re.escape(normalize_phrase(prefix)) + r"\s*([\d०-९০-৯௦-௯౦-౯]+(?:[.,][\d०-९০-৯௦-௯౦-౯]+)?)\s*" + re.escape(normalize_phrase(suffix))
            match = re.fullmatch(pattern, normalized, flags=re.IGNORECASE)
            if match:
                semantic = "price_offer"
                number = _ascii_digits(match.group(1))
        translation = SEMANTICS.get(semantic or "", {}).get(target_language_code)
        if translation is None:
            raise ProviderError("demo_phrase_unknown")
        return translation.replace("{number}", number or "")

    def extract(self, text: str, recent_messages: list[RecentMessage], session_unit: str) -> ExtractionPayload:
        normalized = unicodedata.normalize("NFC", text)
        folded = normalized.casefold()
        ascii_text = _ascii_digits(normalized)
        events: list[AnalysisEvent] = []
        terms: list[AnalysisTerm] = []
        clarifications: list[str] = []
        numbers = list(re.finditer(r"(?<!\w)\d+(?:[.,]\d+)*(?!\w)", ascii_text))
        for number_match in numbers:
            left = max(0, number_match.start() - 36)
            right = min(len(ascii_text), number_match.end() + 36)
            nearby = ascii_text[left:right].casefold()
            if not any(term.casefold() in nearby for terms_for_language in PRICE_TERMS.values() for term in terms_for_language):
                continue
            number_token = number_match.group().replace(",", "")
            try:
                amount = float(Decimal(number_token))
            except (InvalidOperation, ValueError):
                continue
            evidence = normalized
            explicit_unit = _explicit_unit(folded, session_unit)
            events.append(AnalysisEvent(type="price_proposal", amount=amount, unit=explicit_unit, evidence=evidence, confidence="medium"))
            break

        has_acceptance = any(term.casefold() in folded for term in ACCEPT_TERMS)
        has_rejection = any(term.casefold() in folded for term in REJECT_TERMS)
        conditional = has_acceptance and any(term.casefold() in f" {folded} " for term in CONDITION_TERMS)
        if conditional:
            events.append(AnalysisEvent(type="conditional_acceptance", evidence=normalized, confidence="medium"))
        elif has_acceptance and not has_rejection:
            events.append(AnalysisEvent(type="acceptance", evidence=normalized, confidence="medium"))
        if has_rejection:
            events.append(AnalysisEvent(type="rejection", evidence=normalized, confidence="medium"))
        if "?" in normalized or "؟" in normalized:
            events.append(AnalysisEvent(type="question", evidence=normalized, confidence="high"))
            clarifications.append("unclear_reference")

        if any(term.casefold() in folded for term in QUALITY_TERMS):
            evidence = next(term for term in QUALITY_TERMS if term.casefold() in folded)
            found = re.search(re.escape(evidence), normalized, flags=re.IGNORECASE)
            terms.append(AnalysisTerm(kind="quality", evidence=found.group(0) if found else normalized))

        if any(term in folded for term in ("maybe", "tomorrow", "देखते हैं", "उद्या", "কাল", "நாளை", "రేపు")):
            clarifications.append("unclear_reference")
        return ExtractionPayload(events=events, terms=terms, clarifications=list(dict.fromkeys(clarifications)))


def _explicit_unit(text: str, session_unit: str) -> str | None:
    aliases = {
        "kg": ("kg", "kilogram", "किलो", "किलोग्राम", "किलो그램", "কেজি", "கிலோ", "కిలో"),
        "quintal": ("quintal", "क्विंटल", "কুইন্টাল", "குவிண்டால்", "క్వింటాల్"),
        "tonne": ("tonne", "ton", "टन", "টন", "டன்", "టన్ను"),
        "piece": ("piece", "पीस", "টুকরা", "துண்டு", "ముక్క"),
        "dozen": ("dozen", "दर्जन", "ডজন", "டஜன்", "డజను"),
        "litre": ("litre", "liter", "लीटर", "লিটার", "லிட்டர்", "లీటర్"),
        "bag": ("bag", "बोरी", "ব্যাগ", "பை", "సంచి"),
    }
    for alias in aliases.get(session_unit.casefold(), (session_unit.casefold(),)):
        if alias and alias in text:
            return session_unit
    return None
