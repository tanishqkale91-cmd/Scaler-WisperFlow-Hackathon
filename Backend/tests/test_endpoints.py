import logging
import unittest

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.providers.base import AIProvider, ProviderError
from app.schemas import ExtractionPayload


SAMPLE = {
    "messageId": "message-1",
    "speaker": "buyer",
    "text": "I offer 20 rupees per kg.",
    "sourceLanguageCode": "en-IN",
    "targetLanguageCode": "hi-IN",
    "session": {"product": "Onions", "quantity": 100, "unit": "kg", "startingPrice": None},
    "recentMessages": [],
}


class FakeProvider(AIProvider):
    def __init__(self, mode="demo", fail_translate=False, fail_extract=False):
        self.mode = mode
        self.simulated = mode == "demo"
        self.fail_translate = fail_translate
        self.fail_extract = fail_extract
        self.translate_calls = 0

    def translate(self, text, source_language_code, target_language_code):
        self.translate_calls += 1
        if self.fail_translate:
            raise ProviderError("ai_unavailable")
        return "एक नमूना अनुवाद"

    def extract(self, text, recent_messages, session_unit):
        if self.fail_extract:
            raise ProviderError("ai_unavailable")
        return ExtractionPayload()


class EndpointTests(unittest.TestCase):
    def test_health_demo_and_sarvam_never_reveal_key(self):
        demo_settings = Settings()
        with self.subTest(mode="demo"):
            response = TestClient(create_app(demo_settings, FakeProvider(mode="demo"))).get("/api/health")
            payload = response.json()
            self.assertEqual(payload["mode"], "demo")
            self.assertFalse(any("key" in field.lower() or "secret" in field.lower() for field in payload))

        secret = "test-secret-key-12345"
        self.assertTrue(secret)
        sarvam_settings = Settings(api_key=secret, ai_provider="sarvam")
        with self.subTest(mode="sarvam"):
            response = TestClient(create_app(sarvam_settings, FakeProvider(mode="sarvam"))).get("/api/health")
            self.assertEqual(response.json()["mode"], "sarvam")
            self.assertNotIn(secret, response.text)

    def test_validation_rejects_language_blank_long_and_unknown_fields(self):
        client = TestClient(create_app(Settings(), FakeProvider()))
        bad_values = [
            {**SAMPLE, "sourceLanguageCode": "xx-IN"},
            {**SAMPLE, "text": "   "},
            {**SAMPLE, "text": "x" * 501},
            {**SAMPLE, "unexpected": "ignored?"},
            {**SAMPLE, "recentMessages": [{"speaker": "seller", "text": "ok", "languageCode": "en-IN"}] * 7},
        ]
        for bad in bad_values:
            self.assertEqual(client.post("/api/analyze-message", json=bad).status_code, 422)

    def test_oversized_body_is_rejected(self):
        client = TestClient(create_app(Settings(), FakeProvider()))
        response = client.post("/api/analyze-message", content=b" " * 16_385, headers={"content-type": "application/json"})
        self.assertEqual(response.status_code, 413)

    def test_same_language_skips_translation_provider_call(self):
        provider = FakeProvider()
        client = TestClient(create_app(Settings(), provider))
        body = {**SAMPLE, "sourceLanguageCode": "hi-IN", "targetLanguageCode": "hi-IN"}
        response = client.post("/api/analyze-message", json=body)
        self.assertEqual(response.json()["translation"]["status"], "not_needed")
        self.assertEqual(provider.translate_calls, 0)

    def test_translation_failure_does_not_fail_analysis(self):
        provider = FakeProvider(fail_translate=True)
        result = TestClient(create_app(Settings(), provider)).post("/api/analyze-message", json=SAMPLE).json()
        self.assertEqual(result["translation"]["status"], "failed")
        self.assertEqual(result["analysis"]["status"], "done")

    def test_analysis_failure_does_not_fail_translation(self):
        provider = FakeProvider(fail_extract=True)
        result = TestClient(create_app(Settings(), provider)).post("/api/analyze-message", json=SAMPLE).json()
        self.assertEqual(result["translation"]["status"], "done")
        self.assertEqual(result["analysis"]["status"], "failed")

    def test_sarvam_failure_never_falls_back_to_demo(self):
        provider = FakeProvider(mode="sarvam", fail_translate=True)
        result = TestClient(create_app(Settings(api_key="not-real", ai_provider="sarvam"), provider)).post("/api/analyze-message", json=SAMPLE).json()
        self.assertEqual(result["mode"], "sarvam")
        self.assertEqual(result["translation"]["provider"], "sarvam")
        self.assertFalse(result["translation"]["simulated"])
        self.assertEqual(result["translation"]["status"], "failed")

    def test_message_text_and_secret_are_not_logged(self):
        provider = FakeProvider()
        app = create_app(Settings(api_key="top-secret", ai_provider="sarvam"), provider)
        capture = __import__("io").StringIO()
        handler = logging.StreamHandler(capture)
        logger = logging.getLogger("bhashini.api")
        logger.addHandler(handler)
        try:
            TestClient(app).post("/api/analyze-message", json={**SAMPLE, "text": "private message text"})
        finally:
            logger.removeHandler(handler)
        self.assertNotIn("private message text", capture.getvalue())
        self.assertNotIn("top-secret", capture.getvalue())


if __name__ == "__main__":
    unittest.main()
