import json
import unittest

import httpx

from app.config import Settings
from app.providers.base import ProviderError
from app.providers.sarvam import SarvamProvider


def make_settings():
    return Settings(api_key="mock-secret-key", ai_provider="sarvam", retry_backoff_seconds=0)


class SarvamProviderMockedTests(unittest.TestCase):
    def provider(self, handler):
        return SarvamProvider(make_settings(), transport=httpx.MockTransport(handler))

    def test_translation_success_and_request_contract(self):
        def handler(request):
            self.assertEqual(request.url.path, "/translate")
            self.assertEqual(request.headers["api-subscription-key"], "mock-secret-key")
            body = json.loads(request.content)
            self.assertEqual(body["source_language_code"], "hi-IN")
            self.assertEqual(body["target_language_code"], "mr-IN")
            self.assertEqual(body["numerals_format"], "international")
            return httpx.Response(200, json={"translated_text": "नमस्कार", "source_language_code": "hi-IN", "request_id": "x"})
        self.assertEqual(self.provider(handler).translate("नमस्ते", "hi-IN", "mr-IN"), "नमस्कार")

    def test_429_then_success_retries_once(self):
        count = 0
        def handler(request):
            nonlocal count
            count += 1
            return httpx.Response(429) if count == 1 else httpx.Response(200, json={"translated_text": "ok"})
        self.assertEqual(self.provider(handler).translate("x", "hi-IN", "mr-IN"), "ok")
        self.assertEqual(count, 2)

    def test_429_twice_maps_to_rate_limited(self):
        count = 0
        def handler(request):
            nonlocal count
            count += 1
            return httpx.Response(429)
        with self.assertRaises(ProviderError) as caught:
            self.provider(handler).translate("x", "hi-IN", "mr-IN")
        self.assertEqual(caught.exception.error_code, "ai_rate_limited")
        self.assertEqual(count, 2)

    def test_403_maps_to_auth_error(self):
        with self.assertRaises(ProviderError) as caught:
            self.provider(lambda request: httpx.Response(403)).translate("x", "hi-IN", "mr-IN")
        self.assertEqual(caught.exception.error_code, "ai_auth_error")

    def test_timeout_is_safe(self):
        def handler(request):
            raise httpx.ReadTimeout("private timeout detail")
        with self.assertRaises(ProviderError) as caught:
            self.provider(handler).translate("x", "hi-IN", "mr-IN")
        self.assertEqual(caught.exception.error_code, "timeout")

    def test_malformed_and_missing_translation_are_bad_response(self):
        malformed = self.provider(lambda request: httpx.Response(200, content=b"not-json"))
        missing = self.provider(lambda request: httpx.Response(200, json={"source_language_code": "hi-IN"}))
        for provider in (malformed, missing):
            with self.assertRaises(ProviderError) as caught:
                provider.translate("x", "hi-IN", "mr-IN")
            self.assertEqual(caught.exception.error_code, "ai_bad_response")

    def test_fenced_extraction_json_is_parsed(self):
        body = {"events": [], "terms": [], "clarifications": []}
        response = {"choices": [{"message": {"content": f"```json\n{json.dumps(body)}\n```"}}]}
        parsed = self.provider(lambda request: httpx.Response(200, json=response)).extract("Hello", [], "kg")
        self.assertEqual(parsed.events, [])
        self.assertEqual(parsed.terms, [])


if __name__ == "__main__":
    unittest.main()
