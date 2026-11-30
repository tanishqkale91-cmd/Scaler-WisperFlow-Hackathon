# AI Backend Adapter Report

## Summary

The frontend now detects the original backend or the AI team backend from `/api/health` and caches that flavor in memory. The original backend calls retain their existing endpoints and response passthrough. For the AI team backend, analysis posts only to `/api/negotiation/message`, using the local session ID and message ID. The adapter ignores the returned `deal`, never calls server start/confirm/deal/history/audio routes, and leaves local deal confirmation as the source of truth.

The adapter does not use the AI team's demo echo as a translation. It marks that translation unavailable, drops demo acceptance signals, and keeps model terms unverified. A price is verified only when its number is present in the original message; evidence is a literal source substring. Analysis signals remain unverified. Deal-term translation is marked unavailable because that API has no translation-only route.

The AI team backend stores submitted message text, translated text and analysis in SQLite. The UI banner and README disclose that storage. The server's retention policy is unclear from the supplied code.

## Files changed

- `Frontend/vite-project/src/services/aiClient.ts`: dual-backend facade, flavor cache, safe team error mapping, 45-second team message timeout, mode notification and team request body.
- `Frontend/vite-project/src/services/teamBackendMapper.ts`: pure flavor detection and response mapping; team deal response is not read.
- `Frontend/vite-project/src/services/numberVerification.ts`: Unicode digit conversion and source-number/evidence verification.
- `Frontend/vite-project/src/services/teamBackendMapper.test.ts`: fixture-based tests for the mapper and verification logic.
- `Frontend/vite-project/src/types/analysis.ts`: permits unknown mode (`null`) until the team backend reports it; model identifiers are nullable for team health.
- `Frontend/vite-project/src/features/ai/messageRequest.ts` and `Frontend/vite-project/src/persistence/syncRunner.ts`: pass the local session ID to analysis.
- `Frontend/vite-project/src/features/ai/useAiHealth.ts` and `AiHealthBanner.tsx`: show unknown mode until a team message response establishes it, then update in memory; show server-storage disclosure and accurate team demo copy.
- `Frontend/vite-project/src/features/conversation/ConversationFeed.tsx`: explains team demo echo and hides retry for `demo_no_translation`.
- `Frontend/vite-project/src/features/deal/DealSummary.tsx`: explains unavailable team term translation and hides retry for `translation_unavailable`.
- `Frontend/vite-project/src/features/tracker/NegotiationTracker.tsx`: presents AI term paraphrases as plain suggested text instead of quoting them as source evidence.
- `README.md`: documents dual-backend demo differences and AI team server-side message storage in the Privacy and Known limitations sections.
- `docs/AI_TEAM_REQUESTS.md`: ranked API requests for the AI team.

No dependencies were added. No files under `ai-backend/` or `Backend/` were changed. Docker/Compose, nginx, smoke test, Dockerfiles and Vercel configuration were not changed. Neither server was started or called.

## Decisions and limits

- **Same-language message:** the client still sends `/api/negotiation/message` with identical source and target language codes. On a successful response, translation is `not_needed`. If the request errors, only analysis is failed; translation stays `not_needed` and never reuses the original text as a translation. This follows the requested safe behavior because the server currently calls its translation service even for identical codes and provider behavior for that case is unclear.
- **Team mode:** health reports `mode: null` before a successful team message response. A live message records `sarvam`; a demo response records `demo`. This memory resets on page reload. If a previously detected team server becomes unreachable, the banner retains an explicit server-storage notice.
- **Lost server state:** the local session ID is sent directly. There is no mapping or replay/recovery. Since `/message` treats an unknown ID as a new session, a server restart can discard backend context silently; the local browser session and confirmation record remain local. `client_message_id` is sent, but the current AI backend ignores it, so duplicate prevention after an ambiguous timeout is not guaranteed. The adapter does not automatically retry.
- **Verification:** numeric verification checks whether the extracted numeric amount equals a number in the original text after NFC, whitespace and Indic digit normalization. It does not prove the number is a price rather than another number in the message, nor verify currency, unit basis, product, quantity, or term meaning. Those values can be false positives if the same number appears in another context. The backend supplies no evidence span; the adapter constructs a local source excerpt around a matching number.
- **Terms and signals:** payment/delivery model paraphrases are capped at 200 characters and stay unverified; they are plain text in the Needs check tracker. Existing deal suggestion logic filters on `verified`, so these unverified terms cannot become suggestion chips. Acceptance/rejection events are also unverified and appear in Needs check. Demo acceptance is dropped.
- **Error privacy:** team HTTP detail/message content is inspected only in memory for rate-limit keywords, then discarded. The UI and stored AI result receive stable codes only. The original-backend path keeps its existing error behavior as approved.
- **Timeout:** team message requests use 45 seconds. A timeout becomes `timeout`; no network retry is scheduled. Same-language timeout leaves translation `not_needed` and fails analysis.

## Verification results

| Check | Result | Evidence |
|---|---|---|
| TypeScript project type check | PASSED | `./node_modules/.bin/tsc -b --pretty false` exited 0. |
| Lint | PASSED | `npm run lint` exited 0. Oxlint reported existing warnings in untouched files (`HistoryPage`, `AgreementPage`, `SessionRepositoryProvider`, `PwaProvider`, `OfflineRuntimeProvider`, and `NegotiationWorkspace`); no warning points to the adapter changes. |
| Vitest | PASSED (fixtures) | `npm run test -- --reporter=verbose`: 3 files passed, 33 tests passed. Adapter fixtures include Hindi source text, ASCII and Devanagari numerals, live/demo messages, acceptance/rejection, and price mismatch. Existing deal and offline/persistence suites also passed. |
| Production build | PASSED | `npm run build` exited 0; Vite 8.4.0 transformed 91 modules. Output: JS 397.38 kB (118.83 kB gzip), CSS 37.34 kB (7.62 kB gzip), HTML 0.82 kB (0.45 kB gzip). |
| Real HTTP behavior against either backend | NOT TESTED | Per instruction, neither backend was called or started. |
| Browser rendering, UI retry behavior, privacy banner and confirmation flow | NOT TESTED | No browser/server run was allowed. |
| Timeout-after-commit/idempotent retry behavior | NOT TESTED | The current server ignores `client_message_id`; no server or network test was run. |
| Compose, nginx and deployment behavior | NOT TESTED | Those files were explicitly out of scope and were not run or changed. |

## Owner's manual checklist

Run these checks later against an authorized deployment; this report does not claim they passed.

1. With the original backend, verify `/api/health` selects the original path and its health, analysis and term-translation requests/response mappings remain unchanged.
2. With the AI team backend, verify the app detects `{"status":"healthy"}`, shows connected with unknown mode, and does not claim Sarvam is connected before a message response.
3. Inspect a team message request: it should be a single POST to `/api/negotiation/message` with local `session_id`, `client_message_id`, text, speaker and BCP-47 language fields. Confirm no `/start`, `/confirm`, `/deal`, `/messages` or audio request occurs.
4. With a live response, confirm the banner changes to Sarvam connected, translated text is shown, and no backend `deal` values or confirmations change the local deal.
5. With demo mode, send text that includes “deal” or “agreed”; confirm the source is not displayed as a translation, no acceptance tracker event is created, the exact demo-unavailable copy appears, and the Retry button is absent.
6. Send an identical-language message. Confirm it is still posted; successful analysis shows translation not needed. Simulate a server error and confirm only analysis fails while no original text is shown as a translation.
7. Test a price written with ASCII and Devanagari digits, then a model price absent from the message. Matching values should show a source excerpt and verified offer; absent values should remain under Needs check. Inspect all evidence against the literal original text.
8. Test live acceptance/rejection and payment/delivery paraphrases. Confirm those remain unverified, paraphrases are plain text under Needs check, and none appear as deal suggestion chips.
9. Test known unit mismatch (`kg` versus `quintal`) and an unknown model unit; only the known different unit should flag.
10. Test 422, 429, rate-limit text in an error body, generic 5xx, network loss and timeout. Confirm UI/storage receives only safe error codes and the team call is not automatically repeated.
11. Request deal-term translation. Confirm every item fails with `translation_unavailable`, no text is echoed, the specified explanatory copy appears, and there is no Retry button.
12. Confirm both the initial team health banner and known-mode team banners state that submitted messages are stored by the AI server. Review deployment retention/access policy with the AI team.
13. Verify finalization requires both local buyer and seller confirmations for the same current terms, and editing terms clears prior confirmation.

## Known limitations

- The current team backend cannot translate deal terms and echoes no-key message text. Message translation in team demo mode is unavailable by design in the adapter.
- `client_message_id` is preparatory only until the AI team stores and honors it. Ambiguous timeouts can still result in duplicate server message rows if a user retries manually.
- A wiped/restarted backend can silently create empty context for the existing local session ID. The approved integration intentionally has no recovery/replay behavior.
- Price evidence verifies numeric presence only; it is not semantic proof that the number is the proposed price or uses the intended unit/currency basis.
- The UI cannot establish AI server retention/deletion behavior from the supplied code. Server message storage is disclosed, and the hosting policy remains an owner question.
- Runtime behavior and actual provider responses remain NOT TESTED.
