import unittest

from app.providers.base import ProviderError
from app.providers.demo import DemoProvider
from app.schemas import RecentMessage
from app.services.verification import verify_extraction


class DemoProviderTests(unittest.TestCase):
    def setUp(self):
        self.provider = DemoProvider()

    def test_known_phrase_is_translated_and_simulated(self):
        translated = self.provider.translate("Hello.", "en-IN", "hi-IN")
        self.assertEqual(translated, "नमस्ते।")
        self.assertTrue(self.provider.simulated)

    def test_unknown_phrase_has_safe_error(self):
        with self.assertRaises(ProviderError) as caught:
            self.provider.translate("Could you bring these tomorrow?", "en-IN", "mr-IN")
        self.assertEqual(caught.exception.error_code, "demo_phrase_unknown")

    def test_price_extraction_uses_verified_evidence(self):
        text = "I offer 20 rupees per kg."
        result = verify_extraction(self.provider.extract(text, [], "kg"), text, "kg")
        self.assertEqual(result.events[0].type, "price_proposal")
        self.assertEqual(result.events[0].amount, 20)
        self.assertTrue(result.events[0].verified)

    def test_acceptance_and_rejection_are_non_final_signals(self):
        acceptance = self.provider.extract("I accept.", [], "kg")
        rejection = self.provider.extract("I cannot accept.", [], "kg")
        self.assertEqual(acceptance.events[0].type, "acceptance")
        self.assertEqual([event.type for event in rejection.events], ["rejection"])
        self.assertFalse(any("final" in event.model_dump() for event in acceptance.events))

    def test_native_digit_offer_template(self):
        result = self.provider.translate("मैं २२ रुपये प्रति किलो देता हूँ।", "hi-IN", "mr-IN")
        self.assertIn("22", result)

    def test_sample_uncertainty_produces_clarification(self):
        result = self.provider.extract("Maybe tomorrow, let's see.", [RecentMessage(speaker="seller", text="I offer 20 rupees per kg.", languageCode="en-IN")], "kg")
        self.assertIn("unclear_reference", result.clarifications)


if __name__ == "__main__":
    unittest.main()
