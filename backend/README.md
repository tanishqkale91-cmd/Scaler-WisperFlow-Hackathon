# BHASHINI Negotiation Engine — Backend

Voice-first multilingual commercial negotiation mediator built with **FastAPI** and **Sarvam AI**.

## Features
- **Multilingual Translation** (`sarvam_service.py`) — translates buyer/seller messages across Indian languages.
- **Speech-to-Text** (`sarvam_stt.py`, `POST /api/audio/transcribe`) — transcribes uploaded audio (`.webm`, `.wav`, `.mp3`, `.mp4`, `.ogg`).
- **AI Negotiation Analysis** (`ai_service.py`) — extracts intent, product, quantity, unit, price, terms, and explicit acceptance.
- **Deal State Machine** (`negotiation_service.py`) — tracks `ongoing` → `pending_confirmation` → `confirmed` with dual-party confirmation.
- **SQLite Persistence** (`database.py`) — stores sessions and message history.

## Setup & Run

1. **Create and activate a virtual environment**
   ```bash
   python -m venv .venv
   # Windows
   .venv\Scripts\activate
   # macOS/Linux
   source .venv/bin/activate
   ```

2. **Install dependencies**
   ```bash
   pip install -r backend/requirements.txt
   ```

3. **Configure environment variables**
   Copy `backend/.env.example` to `.env` in the project root and set your key:
   ```env
   SARVAM_API_KEY="your_sarvam_api_key_here"
   ```
   *(If `SARVAM_API_KEY` is omitted, the app runs in `demo` mode.)*

4. **Start the server**
   ```bash
   uvicorn app.main:app --reload
   ```
   *(Run from inside `backend/`, or run `uvicorn backend.app.main:app --reload` from the parent directory.)*

5. **Open Swagger UI**
   Visit [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

## Docker

From inside `backend/`:
```bash
docker build -t bhashini-backend .
docker run -p 8000:8000 -e SARVAM_API_KEY="your_key" bhashini-backend
```
