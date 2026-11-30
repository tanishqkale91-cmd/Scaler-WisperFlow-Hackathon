import logging
import unittest

import httpx
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.providers.base import AIProvider, ProviderError
from app.providers.sarvam import SarvamProvider
from app.schemas import ExtractionPayload


class FakeProvider(AIProvider):
    def __init__(self, mode="demo", failing_text=None):
        self.mode = mode
        self.simulated = mode == "demo"
        self.failing_text = failing_text
        self.calls = []

    def translate(self, text, source_language_code, target_language_code):
        self.calls.append(text)
        if text == self.failing_text:
            raise ProviderError("demo_phrase_unknown" if self.mode == "demo" else "ai_unavailable")
        return "translated sample"

    def extract(self, text, recent_messages, session_unit):
        return ExtractionPayload()


SAMPLE = {"items": [{"id": "quality", "text": "fresh onions"}], "sourceLanguageCode": "hi-IN", "targetLanguageCode": "mr-IN"}


class TranslateTextEndpointTests(unittest.TestCase):
    def test_success_and_per_item_failure_are_independent(self):
        provider = FakeProvider(failing_text="unsupported")
        response = TestClient(create_app(Settings(), provider)).post("/api/translate-text", json={**SAMPLE, "items": [SAMPLE["items"][0], {"id": "extra", "text": "unsupported"}]})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["mode"], "demo")
        self.assertEqual(response.json()["items"][0]["status"], "done")
        self.assertTrue(response.json()["items"][0]["simulated"])
        self.assertEqual(response.json()["items"][1]["status"], "failed")
        self.assertEqual(response.json()["items"][1]["errorCode"], "demo_phrase_unknown")

    def test_same_language_does_not_call_provider(self):
        provider = FakeProvider()
        response = TestClient(create_app(Settings(), provider)).post("/api/translate-text", json={**SAMPLE, "sourceLanguageCode": "hi-IN", "targetLanguageCode": "hi-IN"})
        self.assertEqual(response.json()["items"][0]["status"], "not_needed")
        self.assertEqual(provider.calls, [])

    def test_validation_rejects_empty_too_many_bad_language_blank_long_and_unknown_fields(self):
        client = TestClient(create_app(Settings(), FakeProvider()))
        invalid = [
            {**SAMPLE, "items": []},
            {**SAMPLE, "items": [{"id": str(index), "text": "ok"} for index in range(7)]},
            {**SAMPLE, "sourceLanguageCode": "xx-IN"},
            {**SAMPLE, "items": [{"id": "x", "text": " "}]},
            {**SAMPLE, "items": [{"id": "x", "text": "x" * 301}]},
            {**SAMPLE, "extra": True},
        ]
        for body in invalid:
            self.assertEqual(client.post("/api/translate-text", json=body).status_code, 422)

    def test_oversized_body_is_rejected(self):
        response = TestClient(create_app(Settings(), FakeProvider())).post("/api/translate-text", content=b" " * 16_385, headers={"content-type": "application/json"})
        self.assertEqual(response.status_code, 413)

    def test_sarvam_failure_does_not_fall_back_to_demo(self):
        provider = FakeProvider(mode="sarvam", failing_text="fresh onions")
        response = TestClient(create_app(Settings(api_key="test-key", ai_provider="sarvam"), provider)).post("/api/translate-text", json=SAMPLE)
        item = response.json()["items"][0]
        self.assertEqual(response.json()["mode"], "sarvam")
        self.assertEqual(item["provider"], "sarvam")
        self.assertFalse(item["simulated"])
        self.assertEqual(item["status"], "failed")
        self.assertIsNone(item["text"])

    def test_sarvam_provider_mock_transport_is_used_by_route(self):
        settings = Settings(api_key="mock-secret", ai_provider="sarvam", retry_backoff_seconds=0)
        def handler(request):
            self.assertEqual(request.url.path, "/translate")
            self.assertEqual(request.headers["api-subscription-key"], "mock-secret")
            return httpx.Response(200, json={"translated_text": "ताजा प्याज"})
        provider = SarvamProvider(settings, transport=httpx.MockTransport(handler))
        response = TestClient(create_app(settings, provider)).post("/api/translate-text", json=SAMPLE)
        self.assertEqual(response.json()["items"][0]["status"], "done")
        self.assertEqual(response.json()["items"][0]["provider"], "sarvam")
        self.assertFalse(response.json()["items"][0]["simulated"])
        provider.close()

    def test_term_text_is_not_logged(self):
        capture = __import__("io").StringIO()
        handler = logging.StreamHandler(capture)
        logger = logging.getLogger("bhashini.api")
        logger.addHandler(handler)
        try:
            TestClient(create_app(Settings(), FakeProvider())).post("/api/translate-text", json={**SAMPLE, "items": [{"id": "quality", "text": "private term wording"}]})
        finally:
            logger.removeHandler(handler)
        self.assertNotIn("private term wording", capture.getvalue())


if __name__ == "__main__":
    unittest.main()
