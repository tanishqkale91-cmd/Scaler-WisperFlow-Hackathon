import os
from sarvamai import SarvamAI


def translate_text(
    text: str,
    source_language: str,
    target_language: str
) -> dict:

    key = os.getenv("SARVAM_API_KEY")

    if not key:

        return {
            "translated_text": text,
            "mode": "demo"
        }

    client = SarvamAI(
        api_subscription_key=key
    )

    result = client.text.translate(
        input=text,
        source_language_code=source_language,
        target_language_code=target_language
    )

    return {
        "translated_text": result.translated_text,
        "mode": "live"
    }