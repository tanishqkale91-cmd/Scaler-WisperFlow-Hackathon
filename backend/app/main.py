from dotenv import load_dotenv
load_dotenv()



from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db, get_messages, get_deal

from app.routes.audio import router as audio_router
from app.routes.negotiation import router as negotiation_router


app = FastAPI(
    title="BHASHINI Negotiation Engine API",
    description="Voice-first multilingual negotiation mediator",
    version="1.0.0"
)


# Configure this to your frontend origin in production.
# In Docker development, use the appropriate frontend origin.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():

    init_db()


app.include_router(audio_router)
app.include_router(negotiation_router)


@app.get("/")
def root():

    return {
        "app": "BHASHINI Negotiation Engine",
        "status": "running"
    }


@app.get("/api/health")
def health():

    return {
        "status": "healthy"
    }


@app.get("/api/negotiation/{session_id}/messages")
def conversation_history(
    session_id: str
):

    return get_messages(session_id)


@app.get("/api/negotiation/{session_id}/deal")
def current_deal(
    session_id: str
):

    deal = get_deal(session_id)

    if not deal:

        return {
            "error": "Session not found"
        }

    return deal