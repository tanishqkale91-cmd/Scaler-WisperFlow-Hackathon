# Requests for the AI team

Thanks for sharing the backend. These small API changes would make the frontend integration safer and easier to operate. Requests are ranked by priority.

## Must have

1. **Report mode and model from `/api/health`.** Please return `mode: "demo"|"live"` and a model identifier so the app can label its connection accurately before a message is sent.
2. **Return stable, safe error bodies.** Please use a shape such as `{"error_code":"...","message":"..."}` and keep raw exception/provider text out of client responses; this lets the app handle failures without exposing internals.
3. **Honor `client_message_id` idempotently.** Please store it with the session and return the original result for repeats, so a timeout or retry cannot add the same message twice.
4. **Return 404 for unknown sessions on non-creating routes.** This lets clients distinguish a lost/restarted server session from a valid empty negotiation.

## Should have

1. **Add stateless `POST /api/translate-text` for short items.** The frontend needs arbitrary deal-term translation without creating a negotiation message or mutating a deal.
2. **Remove substring-only demo acceptance.** Treating any occurrence of “deal”, “accept” or “agreed” as acceptance can incorrectly signal agreement without context.
3. **Reset confirmations when any deal term changes.** Price, product, quantity, unit, payment or delivery changes should invalidate both parties’ prior confirmations.
4. **Make CORS origins and database path configurable.** Deployments need an explicit frontend origin and a predictable writable/persistent database location.
5. **Pin `requirements.txt` versions.** This makes builds reproducible and easier to diagnose.

## Other relevant findings

- The demo translation echoes the input as `translated_text`; an explicit `simulated` or `translation_status` field would prevent clients from presenting an echo as a translation.
- Acceptance currently chooses the buyer offer first whenever both offer values exist, even if the other offer was intended. Please require a clear accepted-price reference before setting `agreed_price`.
- `/message` creates fresh empty state for an unknown ID, and currently has no client message ID; together these can silently lose context or duplicate stored messages.
- The API does not define general message-size limits, language validation, or rate limiting. Explicit limits and stable 422/429 contracts would help clients avoid unbounded or ambiguous requests.
- Audio uploads are accepted in multiple MIME types but are always named `recording.webm` for Sarvam. Preserving or normalizing the actual format would reduce transcription failures.
- The Docker copy layout and relative SQLite path resolve the database at `/negotiations.db` in the supplied image. An explicit configurable path would make volume mounting and permissions clear.
