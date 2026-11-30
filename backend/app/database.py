import sqlite3
import json
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "negotiations.db")


def get_connection():

    conn = sqlite3.connect(DB_PATH)

    conn.row_factory = sqlite3.Row

    return conn


def init_db():

    conn = get_connection()

    conn.execute("""
        CREATE TABLE IF NOT EXISTS sessions (
            session_id TEXT PRIMARY KEY,
            deal_json TEXT NOT NULL
        )
    """)

    conn.execute("""
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT NOT NULL,
            speaker TEXT NOT NULL,
            original_text TEXT NOT NULL,
            translated_text TEXT NOT NULL,
            analysis_json TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    conn.commit()

    conn.close()


def get_deal(session_id: str):

    conn = get_connection()

    row = conn.execute(
        "SELECT deal_json FROM sessions WHERE session_id = ?",
        (session_id,)
    ).fetchone()

    conn.close()

    if row:

        return json.loads(row["deal_json"])

    return None


def save_deal(session_id: str, deal: dict):

    conn = get_connection()

    conn.execute("""
        INSERT INTO sessions (session_id, deal_json)
        VALUES (?, ?)
        ON CONFLICT(session_id)
        DO UPDATE SET deal_json = excluded.deal_json
    """, (
        session_id,
        json.dumps(deal, ensure_ascii=False)
    ))

    conn.commit()

    conn.close()


def save_message(
    session_id: str,
    speaker: str,
    original_text: str,
    translated_text: str,
    analysis: dict
):

    conn = get_connection()

    conn.execute("""
        INSERT INTO messages (
            session_id,
            speaker,
            original_text,
            translated_text,
            analysis_json
        )
        VALUES (?, ?, ?, ?, ?)
    """, (
        session_id,
        speaker,
        original_text,
        translated_text,
        json.dumps(analysis, ensure_ascii=False)
    ))

    conn.commit()

    conn.close()


def get_messages(session_id: str):

    conn = get_connection()

    rows = conn.execute("""
        SELECT * FROM messages
        WHERE session_id = ?
        ORDER BY id
    """, (session_id,)).fetchall()

    conn.close()

    return [dict(row) for row in rows]