import os , io
from sarvamai import SarvamAI



def transcribe_audio(audio_bytes:bytes)-> dict:
    api_key = os.getenv("SARVAM_API_KEY")

    if not api_key:
        return {
            "mode": "demo",
            "transcript": None,
            "message": "Sarvam API key not configured"
        }

    client = SarvamAI(
        api_subscription_key=api_key
    )
    audio_files= io.BytesIO(audio_bytes)
    audio_files.name= "recording.webm"

    result = client.speech_to_text.transcribe(
        file=audio_files,
        model="saaras:v4",
        mode="transcribe"
    )

    return {
        "mode": "live",
        "transcript": result.transcript
    }
