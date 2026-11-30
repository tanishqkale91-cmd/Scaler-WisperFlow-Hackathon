from app.schemas import NegotiationAnalysis


def demo_analysis(
    text: str,
    speaker: str,
    previous_deal: dict
) -> NegotiationAnalysis:

    text_lower = text.lower()

    if any(
        word in text_lower
        for word in ["accept", "agreed", "deal"]
    ):

        return NegotiationAnalysis(
            intent="acceptance",
            explicitly_accepts=True,
            offer_type=speaker,
            confidence=0.90
        )

    if any(
        word in text_lower
        for word in ["buy", "need", "want"]
    ):

        return NegotiationAnalysis(
            intent="purchase_request",
            offer_type="buyer",
            confidence=0.80
        )

    return NegotiationAnalysis(
        intent="offer",
        offer_type=speaker,
        clarification_required=True,
        clarification_question=(
            "Please confirm the product, "
            "quantity and price."
        ),
        confidence=0.50
    )