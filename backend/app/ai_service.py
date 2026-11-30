import json
import os

from sarvamai import SarvamAI

from app.schemas import NegotiationAnalysis


SYSTEM_PROMPT = """
You are a neutral commercial negotiation assistant.

Analyze the current speaker's message in the context
of the ongoing negotiation.

Extract the following:

1. Intent
2. Product
3. Quantity
4. Unit
5. Price
6. Currency
7. Offer type: buyer or seller
8. Explicit acceptance
9. Payment terms
10. Delivery terms
11. Clarification requirement
12. Clarification question

Allowed intent values:

purchase_request
offer
counteroffer
acceptance
rejection
clarification
other

Rules:

- Do not invent information.
- Never assume acceptance.
- An offer is not an accepted deal.
- A vague response such as "okay" must not automatically
  be interpreted as acceptance of a specific price.
- Acceptance must refer clearly to the current terms.
- If terms are ambiguous, ask for clarification.
- Distinguish proposed price from agreed price.
- If the user changes quantity or price, treat it as a
  change in terms.
- Return structured JSON.
"""


def analyze_negotiation(
    text: str,
    speaker: str,
    previous_deal: dict
) -> NegotiationAnalysis:

    key = os.getenv("SARVAM_API_KEY")

    if not key:

        from app.demo_service import demo_analysis

        return demo_analysis(
            text,
            speaker,
            previous_deal
        )

    client = SarvamAI(
        api_subscription_key=key
    )

    prompt = f"""
Current speaker: {speaker}

Previous deal:
{json.dumps(previous_deal, ensure_ascii=False)}

Current message:
{text}

Analyze this message.
"""

    response = client.chat.completions(
        model="sarvam-105b-conversations",
        messages=[
            {
                "role": "system",
                "content": SYSTEM_PROMPT
            },
            {
                "role": "user",
                "content": prompt
            }
        ]
    )

    raw = response.choices[0].message.content

    if not raw:
        raise ValueError("Empty AI response")

    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
        raw = raw.strip()


    parsed = json.loads(raw)

        
    
    validated = NegotiationAnalysis.model_validate(
        parsed
    )

    return validated