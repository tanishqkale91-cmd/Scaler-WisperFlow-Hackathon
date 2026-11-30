from fastapi import APIRouter, HTTPException
from uuid import uuid4
import os

from app.schemas import ProcessMessageRequest, DealState
from app.sarvam_service import translate_text
from app.ai_service import analyze_negotiation
from app.negotiation_service import update_deal, confirm_deal

from app.database import (
    get_deal,
    save_deal,
    save_message
)

router = APIRouter(
    prefix="/api/negotiation",
    tags=["Negotiation"]
)


@router.post("/message")
async def process_message(
    request: ProcessMessageRequest
):

    try:

        existing = get_deal(
            request.session_id
        )

        if existing:

            deal = DealState.model_validate(
                existing
            )

        else:

            deal = DealState()

        # Translate
        translation = translate_text(
            request.text,
            request.source_language,
            request.target_language
        )

        translated_text = (
            translation["translated_text"]
        )

        #Analyze the negotiation
        analysis = analyze_negotiation(
            request.text,
            request.speaker,
            deal.model_dump()
        )

        #Update the deal
        updated_deal = update_deal(
            deal,
            analysis,
            request.speaker
        )

        # Save deal
        save_deal(
            request.session_id,
            updated_deal.model_dump()
        )

        #Save message
        save_message(
            request.session_id,
            request.speaker,
            request.text,
            translated_text,
            analysis.model_dump()
        )

        #Return response

        return {
            "original_text": request.text,
            "translated_text": translated_text,
            "analysis": analysis.model_dump(),
            "deal": updated_deal.model_dump(),
            "mode": translation["mode"]
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


@router.post("/start")
async def start_negotiation():

    session_id = str(uuid4())

    deal = DealState()

    save_deal(
        session_id,
        deal.model_dump()
    )

    return {
        "session_id": session_id,
        "deal": deal.model_dump(),
        "mode": "demo" if not os.getenv("SARVAM_API_KEY") else "live"
    }        


@router.post("/{session_id}/confirm/{speaker}")
async def confirm(
    session_id: str,
    speaker: str
):

    if speaker not in ["buyer", "seller"]:

        raise HTTPException(
            status_code=400,
            detail="Invalid speaker"
        )

    existing = get_deal(session_id)

    if not existing:

        raise HTTPException(
            status_code=404,
            detail="Session not found"
        )

    deal = DealState.model_validate(
        existing
    )

    updated = confirm_deal(
        deal,
        speaker
    )

    save_deal(
        session_id,
        updated.model_dump()
    )

    return updated.model_dump()
