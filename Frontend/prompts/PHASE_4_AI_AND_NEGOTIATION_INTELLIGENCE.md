# PHASE 4: AI AND NEGOTIATION INTELLIGENCE

Project: BHASHINI Negotiation Engine
Prerequisite: Phase 3 (Live Conversation) is implemented.

This is the authoritative specification for Phase 4. Implement Phase 4 ONLY. Follow `AGENTS.md` for the permanent rules.

Phase 4 adds the project's **first backend** (Python + FastAPI, in `Backend/` next to `Frontend/`), a Sarvam AI adapter, a demo engine that works without keys, translation of each message, extraction of negotiation terms, and a negotiation tracker in the workspace.

---

## 1. Environment rules (read first)

- The Codex sandbox has **no network access**. Do NOT run `npm install` or `pip install`. Do NOT try to call the real Sarvam API.
- The frontend adds **no new dependencies**.
- The backend may use ONLY these Python packages, which the project owner installs: `fastapi`, `uvicorn`, `httpx`, `pydantic` (v2). Create `Backend/requirements.txt` listing them (no pinned versions needed unless you know them). Tests use the standard library `unittest` plus FastAPI's `TestClient`. Do not use any other package, including the `sarvamai` SDK: call the REST endpoints with `httpx`.
- If you believe another dependency is needed, stop and ask.
- Sarvam behaviour cannot be tested for real here. Test the Sarvam provider with `httpx.MockTransport` and canned responses, and label those results "PASSED (mocked)". Real-API checks are NOT TESTED and will be done by the project owner.

---

## 2. Verified Sarvam API facts (checked against docs.sarvam.ai on 30 Nov 2026)

Treat these as the contract. Make URLs, model names, mode and limits configurable through environment variables with these defaults. Do not invent other parameters. If a real response differs, the provider must fail safely (section 5.5), not guess.

**Authentication:** every request sends the header `api-subscription-key: <key>`. The key comes only from the backend environment.

**Translation:** `POST https://api.sarvam.ai/translate`, JSON body:

```json
{
  "input": "text to translate",
  "source_language_code": "hi-IN",
  "target_language_code": "mr-IN",
  "model": "mayura:v1",
  "mode": "formal",
  "numerals_format": "international"
}
```

- Response contains `translated_text` (and `source_language_code`, `request_id`).
- `mayura:v1` supports Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. This covers all six project languages: `bn-IN`, `en-IN`, `hi-IN`, `mr-IN`, `ta-IN`, `te-IN`.
- Input limit: 1000 characters for `mayura:v1` (2000 for `sarvam-translate:v1`). Project messages are capped at 500, so this is safe.
- Modes for mayura: `formal` (documented default), `classic-colloquial`, `modern-colloquial`. Default to `formal`, configurable via env.
- Use `numerals_format: "international"` so prices keep ordinary digits (0-9).
- Always pass explicit source and target codes. Do not use `auto`.
- Documented errors: 400, 403, 422, 429, 500.

**Chat (for extraction):** `POST https://api.sarvam.ai/v1/chat/completions`, JSON body with `model` (default `sarvam-105b`), `messages`, and optionally `response_format` of type `json_schema` (`{"type": "json_schema", "json_schema": {"name": ..., "strict": true, "schema": {...}}}`). The answer is in `choices[0].message.content`. `sarvam-m` is deprecated, do not use it.

Environment variables (all optional):

```
SARVAM_API_KEY=            # empty or missing => demo mode
AI_PROVIDER=               # "demo" forces demo mode even if a key exists
SARVAM_BASE_URL=https://api.sarvam.ai
SARVAM_TRANSLATE_MODEL=mayura:v1
SARVAM_TRANSLATE_MODE=formal
SARVAM_CHAT_MODEL=sarvam-105b
ALLOWED_ORIGINS=http://localhost:5173
REQUEST_TIMEOUT_SECONDS=15
```

Provide `Backend/.env.example` with placeholders only. The backend must start with no `.env` file and no variables set.

---

## 3. Goals

1. Every sent message is translated into the other participant's language and shown beside the original.
2. Every message is analysed for negotiation information. A tracker shows what has been proposed, by whom, with evidence.
3. The app is fully demonstrable without keys (demo mode), and every simulated result is labelled as simulated.
4. Messages are never lost, duplicated or altered if AI fails.

---

## 4. Core principles (these override convenience)

1. **The AI is a neutral mediator.** It never invents prices, quantities, promises, agreements or conditions.
2. **Nothing is finalized.** No acceptance, however clear, creates a final price or agreement in Phase 4. Acceptance is shown as a "possible acceptance, not final" signal only.
3. **Every tracked item has a source:** the message id, the speaker and an evidence snippet that actually occurs in the original text. Items whose evidence or numbers cannot be verified are shown as "Needs check" and do NOT update the headline offers.
4. **Original messages are preserved untouched.** Translation and analysis are attached to the message, never replace it.
5. **No silent substitution.** If Sarvam is configured but a request fails, the UI shows the failure and offers Retry. The backend must NOT quietly answer with demo output in that case. Demo output appears only when the backend is in demo mode, and is always labelled.
6. **Honest labelling.** Real results show "Sarvam AI". Simulated results show "Demo (simulated)". The UI must never present demo output as real AI.

---

## 5. Backend specification (`Backend/`)

### 5.1 Structure (illustrative, keep it modular)

```
Backend/
  requirements.txt
  .env.example
  README.md                 (short: how to create a venv, install, run, test)
  app/
    main.py                 (FastAPI app, CORS, router include)
    config.py               (environment settings, mode selection)
    schemas.py              (pydantic request/response models)
    languages.py            (allowlist of the six language codes)
    routers/ai.py
    providers/base.py       (provider interface)
    providers/sarvam.py
    providers/demo.py
    services/analysis.py    (orchestration and guardrails)
    services/verification.py (evidence/number verification)
  tests/
```

### 5.2 Endpoints

**`GET /api/health`** returns, with no secrets:

```json
{ "status": "ok", "mode": "sarvam" | "demo", "translateModel": "...", "chatModel": "..." }
```

`mode` is `sarvam` only if a key is present and `AI_PROVIDER` is not `demo`. Never return the key or any part of it.

**`POST /api/analyze-message`** request (illustrative):

```json
{
  "messageId": "string",
  "speaker": "buyer" | "seller",
  "text": "original message",
  "sourceLanguageCode": "hi-IN",
  "targetLanguageCode": "mr-IN",
  "session": {
    "product": "Onions", "quantity": 100, "unit": "kg",
    "startingPrice": { "amount": 20, "source": "buyer" } | null
  },
  "recentMessages": [ { "speaker": "buyer", "text": "...", "languageCode": "hi-IN" } ]
}
```

Response (illustrative):

```json
{
  "messageId": "string",
  "mode": "sarvam" | "demo",
  "translation": {
    "status": "done" | "not_needed" | "failed",
    "text": "string | null",
    "targetLanguageCode": "mr-IN",
    "simulated": false,
    "errorCode": "string | null"
  },
  "analysis": {
    "status": "done" | "unavailable" | "failed",
    "simulated": false,
    "events": [ { "type": "...", "amount": 22, "unit": "kg", "evidence": "...", "verified": true, "confidence": "high" } ],
    "terms": [ { "kind": "quality", "evidence": "...", "verified": true } ],
    "clarifications": [ "unit_mismatch" ],
    "errorCode": "string | null"
  }
}
```

Translation and analysis are independent. If one fails, the other is still returned. A translation failure must not discard a successful analysis and vice versa.

Event `type` values: `price_proposal`, `acceptance`, `rejection`, `conditional_acceptance`, `change_request`, `question`, `other`. Whether a price proposal is a buyer offer or a seller counteroffer is decided by `speaker`, never by the AI.

Term `kind` values: `quality`, `payment`, `delivery`, `discount`, `condition`, `other`.

Clarification codes: `ambiguous_price_basis`, `ambiguous_quantity`, `unclear_acceptance`, `unit_mismatch`, `unclear_reference`.

### 5.3 Validation and security

- Validate every input with pydantic: `text` 1 to 500 characters (after trimming), language codes from the six-language allowlist only, `recentMessages` at most 6 items with the same text limit, `messageId` bounded length, unknown fields rejected or ignored safely.
- Reject oversized request bodies.
- CORS only for origins in `ALLOWED_ORIGINS`.
- **Never log message text, translations or the API key.** Log only ids, status codes and timings.
- Outbound requests use a timeout from env. One retry only for HTTP 429 or 5xx with a short backoff. No retry loops.
- Never return raw upstream error bodies to the client. Map them to safe error codes: `ai_unavailable`, `ai_rate_limited`, `ai_auth_error`, `ai_bad_response`, `timeout`.
- When `sourceLanguageCode` equals `targetLanguageCode`, return translation status `not_needed` without calling any provider.

### 5.4 Provider interface

`providers/base.py` defines an interface with `translate(...)` and `extract(...)`. `SarvamProvider` and `DemoProvider` implement it. The orchestrating service depends only on the interface. Provider choice is made once from configuration.

### 5.5 Sarvam provider

- Translation: call `POST /translate` as in section 2. Use `translated_text`. If the field is missing or not a string, treat as `ai_bad_response`.
- Extraction: call chat completions with a system prompt that enforces the neutral-mediator rules (below) and, where supported, `response_format` `json_schema` matching the event/term/clarification shapes. Parse `choices[0].message.content` as JSON. If it is not valid JSON, strip one markdown code fence and retry parsing once. Still invalid, analysis status is `failed` with `ai_bad_response`. Never fabricate a partial result.
- The extraction prompt must instruct the model to: use only what is explicitly stated in the message and the recent context; never infer or invent numbers, units or terms; quote evidence verbatim from the message; return nothing for a field when unsure; never treat a question, suggestion or hypothetical as an offer or agreement; report conditional acceptance as `conditional_acceptance`, not `acceptance`; add a clarification code when something important is ambiguous.
- The prompt and schema live in their own module so they can be reviewed and changed.

### 5.6 Verification guardrails (run on EVERY provider result, demo and Sarvam)

In `services/verification.py`, deterministic and independent of any AI:

1. **Evidence check.** `evidence` must occur in the original `text` after Unicode NFC normalization and whitespace collapsing. If not, the item is `verified: false`.
2. **Number check.** For an event with an `amount`, the amount must appear among the numbers in the original text. Convert native digits (Devanagari, Bengali, Tamil, Telugu) to ASCII digits first. If the amount does not appear, `verified: false`. Amounts expressed only in words will therefore be unverified. That is acceptable and expected.
3. **Sanity checks.** Reject negative or non-numeric amounts, and unreasonable lengths. Drop items that fail these entirely.
4. **Unit check.** If an event's unit differs from the session unit, keep the event and add the `unit_mismatch` clarification.
5. **Acceptance safety.** Strip any attempt by a provider to mark something as final or agreed. The response schema has no such field.

Unverified items are returned with `verified: false`, not hidden, so the UI can show "Needs check".

### 5.7 Demo provider (honest, deterministic, no network)

- **Translation:** a small, clearly limited phrase table for common negotiation sentences across the six languages (for example greetings, asking a price, quantity, discount, acceptance, rejection, "please repeat"), plus number handling. Matching is deterministic and exact or normalized. For any text it does not know, return translation status `failed` with `errorCode: "demo_phrase_unknown"`, so the UI says "Demo mode can only translate a few sample phrases" instead of showing fake output. Never output pseudo-translations or the original text presented as a translation.
- All demo outputs have `simulated: true`.
- **Extraction:** heuristic. Detect a price when digits (including native digits) appear near price words or symbols (for example `₹`, `rs`, rupees and their equivalents in the six languages), plus simple keyword detection for acceptance and rejection phrases in the six languages. Number words are not parsed. This heuristic output also passes through the section 5.6 guardrails.
- Provide a scripted sample negotiation (as test fixtures and documented in the README) that exercises: an opening offer, a counteroffer, a conditional acceptance, a quality term, and an unclear message producing a clarification. It must work end to end in the UI.
- Do not hardcode translations for one specific demo conversation only. The phrase table is general, but small. State its small size honestly in the backend README and in the UI note.

### 5.8 Backend tests (`unittest`)

- Verification guardrails: evidence found and not found, native digit conversion, amount not in text, unit mismatch, negative amount dropped.
- Demo provider: known phrase, unknown phrase returns `demo_phrase_unknown`, price extraction, acceptance and rejection detection, no output claims finality.
- Sarvam provider with `httpx.MockTransport`: success path, 429 then success (one retry), 429 twice, 403, timeout, malformed JSON, missing `translated_text`, markdown-fenced JSON.
- Endpoint tests with `TestClient`: health in both modes, validation errors, same-language `not_needed`, translation failure with analysis success, analysis failure with translation success, no key in any response, message text never present in captured logs.

---

## 6. Frontend specification (`Frontend/vite-project`)

### 6.1 Connectivity

- Add a Vite dev-server proxy so `/api` forwards to `http://localhost:8000` (configuration only, no dependency). Support an optional `VITE_API_BASE_URL` override, default `/api`. Phase 7 will make Docker serve both.
- A small typed client module, for example `src/services/aiClient.ts`. UI components do not call `fetch` directly. Use timeouts (`AbortController`) and map failures to typed errors.
- On workspace load, call `/api/health`. Show a status banner:
  - `mode: sarvam` → "Sarvam AI connected".
  - `mode: demo` → "Demo mode: translations are simulated and limited to a few sample phrases."
  - unreachable → "The AI service is not reachable. Messages are saved, but translation is unavailable. Try again." with a Retry control.
- Replace the Phase 3 notice "Translation is not available yet" with this banner. Never claim Sarvam unless health says so.

### 6.2 Data model (extend, keep backward compatibility)

Phase 3 messages have no AI fields and must keep working. Extend `NegotiationMessage` (illustrative):

```ts
translation?: {
  status: "pending" | "done" | "not_needed" | "failed";
  text: string | null;
  targetLanguageCode: LanguageCode;
  provider: "sarvam" | "demo" | null;
  simulated: boolean;
  errorCode: string | null;
};
analysis?: {
  status: "pending" | "done" | "unavailable" | "failed";
  provider: "sarvam" | "demo" | null;
  simulated: boolean;
  events: AnalysisEvent[];
  terms: AnalysisTerm[];
  clarifications: ClarificationCode[];
  errorCode: string | null;
};
dismissedItemIds?: string[];   // user marked a tracked item "not correct"
```

- Never remove or change `originalText`.
- Add a typed repository method such as `updateMessageAi(sessionId, messageId, patch)` with a success or failure result. A patch may only touch translation, analysis and dismissedItemIds.
- A message with no `translation` (an old Phase 3 message) shows a "Translate" button using the same code path as Retry.

### 6.3 Message flow

1. User sends a message. The original is **saved first** (existing Phase 3 behaviour). The message appears immediately.
2. Then the AI request starts. The card shows "Translating..." and, for analysis, nothing alarming.
3. When the response arrives, persist it through the repository, then render it. If the user left the page, a late response must not crash the app. Updating must be idempotent by message id.
4. On failure, store status `failed` with the error code, show a plain message and a Retry button. Retry must not create a new message.
5. Do not send duplicate in-flight requests for the same message.
6. If the browser is offline, do not fire the request. Mark the message as needing translation with "Waiting for internet" and a Retry button. Automatic background sync is Phase 6.
7. On page load, a message stuck in `pending` (for example after a refresh mid-request) is treated as retryable.
8. Only the latest few messages are sent as `recentMessages` context (maximum 6).

### 6.4 Translation display

- Under each original message show the translation in the other participant's language, with its language native name.
- Show a provider badge on every translation: "Sarvam AI" or "Demo (simulated)".
- Failure messages are plain. The demo error `demo_phrase_unknown` becomes: "Demo mode can only translate a few sample phrases."
- `not_needed` (same language): show nothing extra, or a small "Same language" note.
- The **Listen** control now reads the translation in the target language, using the existing speech output provider and voice matching. Keep a separate control to hear the original. If no voice exists for the language, show the existing no-voice message.
- Add a toggle "Read translations aloud", default on. It only plays when a matching voice exists, and cancels previous playback first. Never block the UI if playback fails.
- Long text must wrap. Text is rendered as text only.

### 6.5 Negotiation tracker

A pure function, for example `deriveNegotiationState(session)` in its own module, computes the tracker from the stored per-message analysis. Nothing is stored separately, so state can never drift from the messages. Rules:

- **Buyer offer:** the latest verified, non-dismissed price proposal made by the buyer. **Seller counteroffer:** the same for the seller. Keep both visible and distinct. Show the unit and the message each came from.
- **Offer history:** all verified price proposals in order with speaker and time.
- **Other terms:** quality, payment, delivery, discount, condition items, each shown with its kind, evidence text (in the speaker's language), and speaker.
- **Signals:** acceptance, conditional acceptance, rejection and change requests are listed as signals with the speaker. Acceptance is labelled "Possible acceptance. Not final. Deal review comes in a later phase." Do not compute a final price.
- **Open questions:** clarifications, shown with plain English text (see limitation 9.4). `unit_mismatch` explains the unit differs from the session unit.
- **Needs check:** unverified items are listed separately and do not change the headline offers.
- **Status label:** always "Negotiating" while the session is active (existing paused and ended labels stay). Do not add other statuses.
- The setup `startingPrice` stays labelled as context and never appears as an offer.
- Every item links to or names its source message. A "Not correct" action on an item adds it to `dismissedItemIds` (saved), removes it from the headline state, and keeps it visible in a "Dismissed" list. Nothing is deleted.
- If analysis is unavailable or failed for some messages, say so: "Some messages could not be analysed", with Retry through the message card. Never show a tracker as complete when it is not.
- Layout: desktop side panel with the existing details panel. Mobile: collapsible section, collapsed by default, with a compact summary line visible (for example the latest buyer offer and seller counteroffer).

### 6.6 Architecture rules

- Separate modules: AI client, health hook, message analysis orchestration hook, derive function, tracker components, message card sections.
- UI depends on the repository interface and the AI client, never on `fetch` or `localStorage` directly.
- Language codes come from the language config. Do not hardcode `hi-IN` style strings in components. If the config's BCP-47 tags are not exactly the codes in section 2, add an explicit mapping in the language config and note it in the report.
- TypeScript strict, no `any`. No new dependencies. Plain CSS with existing tokens.

---

## 7. Out of scope (do not build)

Deal summary, deal review page, confirmation, agreement states, final price or total amount computation, editable terms (Phase 5), IndexedDB, service worker, offline sync queue, Docker files, speech-to-text via Sarvam, WisprFlow, authentication, user accounts, server-side persistence, history page, any Phase 5+ feature.

Do not create empty folders or placeholder files for later phases.

---

## 8. Acceptance criteria

**Backend**
1. Backend starts with no `.env` and no environment variables, in demo mode.
2. `/api/health` reports `demo` without a key and `sarvam` with a (fake) key, and never exposes the key.
3. Validation rejects bad language codes, empty text, text over 500 characters and oversized bodies.
4. Verification guardrails behave as in section 5.6 (tested).
5. Demo provider returns labelled simulated results, returns `demo_phrase_unknown` for unknown text, and never claims finality.
6. Sarvam provider handles success, retry, rate limit, auth error, timeout, malformed and fenced JSON (mocked).
7. Translation and analysis fail independently.
8. A configured but failing Sarvam request never returns demo output.
9. Message text and keys are never logged (tested).

**Frontend**
10. The workspace shows the correct status banner for sarvam, demo and unreachable.
11. A sent message is saved before any AI call. If the AI service is down, the message stays and shows a failed state with Retry. No duplicate is created by Retry.
12. In demo mode, a known sample phrase is translated and badged "Demo (simulated)". An unknown phrase shows the honest limitation message.
13. Same-language sessions do not call the AI for translation.
14. Offline: no request is sent, the message shows "Waiting for internet" with Retry.
15. A refresh during a pending request leaves a retryable message, not a stuck spinner.
16. The tracker shows buyer offer and seller counteroffer separately, with source messages. The sample demo negotiation produces the expected offers.
17. Unverified items appear under "Needs check" and do not change headline offers.
18. Acceptance appears only as "Possible acceptance. Not final." No final price or agreement appears anywhere.
19. "Not correct" dismisses an item, persists across refresh, and keeps it in the Dismissed list.
20. Phase 3 messages without AI fields still render, and can be translated through the Translate button.
21. Listen reads the translation in the target language when a voice exists, with the existing no-voice message otherwise.
22. No `fetch` or `localStorage` use inside UI components. No `any`. No new frontend dependencies.
23. Type check, lint and build pass. Backend `python -m unittest` passes (run from `Backend/`).
24. No Phase 5+ feature exists.

---

## 9. Verification (run each, do not assume)

1. Frontend: type check, lint, build, with real output and bundle sizes.
2. Backend: `python -m unittest discover` from `Backend/`, with real output. If Python or a required package is missing in the sandbox, report exactly what failed, mark the backend tests NOT TESTED, and do not pretend otherwise.
3. Do not start servers if the sandbox forbids binding ports (as in earlier phases). `TestClient` does not need sockets.
4. Browser checks for criteria 10 to 21 only if a browser and a running backend are actually available. Otherwise NOT TESTED. Stubbing the AI client in a temporary build to exercise UI states is allowed, must be fully reverted, and results are labelled "PASSED (stubbed)".
5. Real Sarvam behaviour: NOT TESTED. Do not claim otherwise.

---

## 10. Independent review (separate pass)

Re-read your work as a skeptical reviewer. Check for: any path where demo output could appear as real AI, any path where Sarvam failure falls back silently, accepted items without verified evidence, anything that can create a final price or agreement, lost or duplicated messages, message text or keys in logs, the key reachable from the frontend bundle, UI calling `fetch` or storage directly, hardcoded language codes, unescaped text, dead buttons, scope creep. Fix issues and re-run affected checks.

---

## 11. Report

Write `PHASE_4_REPORT.md` containing: summary and file tree, final data models and API shapes (with changes from the illustrative ones and why), the verified Sarvam facts you relied on and anything you could not confirm, decisions made where the spec left a choice, a results table for every acceptance criterion (PASSED, PASSED (mocked), PASSED (stubbed), FAILED, NOT TESTED, with evidence), known limitations, and confirmation that no Phase 5+ features were implemented.

Known limitations to state honestly: clarification questions are English only; terms are shown in the speaker's language, not translated; the demo phrase table is small; amounts spoken only as words are "Needs check"; real Sarvam behaviour is untested until the owner runs it with a key; Sarvam model names and limits may change.

## 12. Stop

When the report is written, STOP. Do not begin Phase 5.
