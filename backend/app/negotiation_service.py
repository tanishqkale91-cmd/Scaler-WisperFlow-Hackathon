from app.schemas import DealState, NegotiationAnalysis


def update_deal(
    deal: DealState,
    analysis: NegotiationAnalysis,
    speaker: str
) -> DealState:

    old_price = deal.agreed_price

    # Update product information
    if analysis.product:
        deal.product = analysis.product

    if analysis.quantity is not None:
        deal.quantity = analysis.quantity

    if analysis.unit:
        deal.unit = analysis.unit

    if analysis.payment_terms:
        deal.payment_terms = analysis.payment_terms

    if analysis.delivery_terms:
        deal.delivery_terms = analysis.delivery_terms

    # Update the relevant offer
    if analysis.price is not None:

        if speaker == "buyer":
            deal.buyer_offer = analysis.price

        elif speaker == "seller":
            deal.seller_offer = analysis.price

    # Only explicitly validated acceptance
    # of an existing proposal is allowed to
    # change the deal toward confirmation.

    if analysis.explicitly_accepts:

        if deal.buyer_offer is not None:
            deal.agreed_price = deal.buyer_offer

        elif deal.seller_offer is not None:
            deal.agreed_price = deal.seller_offer

    # Critical terms changed:
    # require both sides to confirm again.

    if deal.agreed_price != old_price:

        if deal.status == "confirmed":
            deal.buyer_confirmed = False
            deal.seller_confirmed = False
            deal.status = "ongoing"

    if deal.agreed_price is not None and deal.status == "ongoing":

        deal.status = "pending_confirmation"

    return deal


def confirm_deal(
    deal: DealState,
    speaker: str
) -> DealState:

    if speaker == "buyer":
        deal.buyer_confirmed = True

    elif speaker == "seller":
        deal.seller_confirmed = True

    if (
        deal.buyer_confirmed
        and deal.seller_confirmed
        and deal.agreed_price is not None
        and deal.product is not None
        and deal.quantity is not None
    ):

        deal.status = "confirmed"

    else:

        deal.status = "pending_confirmation"

    return deal