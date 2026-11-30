from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import get_settings
from app.providers.base import ProviderError
from app.providers.sarvam import SarvamProvider
from app.services.verification import verify_extraction


def main() -> int:
    settings = get_settings()
    if not settings.api_key.strip():
        print("SARVAM_API_KEY is not set. Add it to Backend/.env or the environment, then rerun.")
        return 2

    provider = SarvamProvider(settings)
    failed = False
    try:
        try:
            translated = provider.translate("नमस्ते, आपका दिन कैसा है?", "hi-IN", "mr-IN")
            if not translated.strip():
                raise ProviderError("ai_bad_response")
            print("PASS translation: non-empty translated_text")
        except ProviderError as error:
            failed = True
            print(f"FAIL translation: {error.error_code}")
        except Exception:
            failed = True
            print("FAIL translation: ai_bad_response")

        try:
            payload = provider.extract("I offer 20 rupees per kg.", [], "kg")
            verified = verify_extraction(payload, "I offer 20 rupees per kg.", "kg")
            print(f"PASS extraction: events={len(verified.events)} terms={len(verified.terms)} clarifications={len(verified.clarifications)}")
        except ProviderError as error:
            failed = True
            print(f"FAIL extraction: {error.error_code}")
        except Exception:
            failed = True
            print("FAIL extraction: ai_bad_response")
    finally:
        provider.close()
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
