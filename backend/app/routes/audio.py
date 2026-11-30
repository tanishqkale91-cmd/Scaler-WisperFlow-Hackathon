from fastapi import APIRouter, UploadFile, File, HTTPException
from app.sarvam_stt import transcribe_audio

MAX_AUDIO_SIZE=10 * 1024 * 1024 

router= APIRouter(prefix= "/api/audio",tags=["Audio"])

@router.post("/transcribe")
async def transcribe( file: UploadFile = File(...)):
    
    allowed_types= ["audio/mp3","audio/webm","audio/wav","audio/x-wav","audio/mp4","audio/mpeg","audio/ogg"]

    if file.content_type not in allowed_types:
        raise HTTPException(status_code= 415, detail="Unsupported audio format")

    audio= await file.read(MAX_AUDIO_SIZE+1)

    if not audio:
        raise HTTPException(status_code=400, detail= "No audio file found")   

    if len(audio)> MAX_AUDIO_SIZE:
        raise HTTPException(status_code=413, detail= "Audio file is too large")


    try:
        result = transcribe_audio(audio)
        return result
    except Exception as e:
        raise HTTPException(status_code= 502, detail = f"Speech recognition failed:{str(e)}")           
