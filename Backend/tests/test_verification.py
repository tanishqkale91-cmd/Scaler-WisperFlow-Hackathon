import unittest

from app.schemas import AnalysisEvent, AnalysisTerm, ExtractionPayload
from app.services.verification import verify_extraction


class VerificationTests(unittest.TestCase):
    def test_evidence_found_and_not_found(self):
        payload = ExtractionPayload(terms=[
            AnalysisTerm(kind="quality", evidence="fresh onions"),
            AnalysisTerm(kind="delivery", evidence="tomorrow"),
        ])
        result = verify_extraction(payload, "Please send fresh onions tomorrow.", "kg")
        self.assertTrue(result.terms[0].verified)
        self.assertTrue(result.terms[1].verified)
        missing = verify_extraction(ExtractionPayload(terms=[AnalysisTerm(kind="quality", evidence="organic")]), "fresh onions", "kg")
        self.assertFalse(missing.terms[0].verified)

    def test_native_digits_and_amount_absence(self):
        for text, amount in (("भाव ₹२२ प्रति किलो", 22), ("দাম ২৩ টাকা", 23), ("விலை 24 ரூபாய்", 24), ("ధర 25 రూపాయలు", 25)):
            result = verify_extraction(ExtractionPayload(events=[AnalysisEvent(type="price_proposal", amount=amount, evidence=text)]), text, "kg")
            self.assertTrue(result.events[0].verified)
        missing = verify_extraction(ExtractionPayload(events=[AnalysisEvent(type="price_proposal", amount=99, evidence="price proposal")]), "price proposal 22 rupees", "kg")
        self.assertFalse(missing.events[0].verified)

    def test_unit_mismatch_negative_amount_and_no_final_field(self):
        payload = ExtractionPayload(events=[
            AnalysisEvent(type="price_proposal", amount=22, unit="quintal", evidence="₹22 per quintal"),
            AnalysisEvent(type="price_proposal", amount=-2, evidence="₹-2"),
        ])
        result = verify_extraction(payload, "₹22 per quintal and ₹-2", "kg")
        self.assertEqual(len(result.events), 1)
        self.assertIn("unit_mismatch", result.clarifications)
        self.assertNotIn("final", result.events[0].model_dump())


if __name__ == "__main__":
    unittest.main()
