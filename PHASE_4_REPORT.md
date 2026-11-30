# Phase 4 implementation report

## Summary

Phase 4 adds a FastAPI backend with provider selection centralized in `app.config`, a key-free deterministic demo provider, a REST based Sarvam provider, neutral extraction prompts, verification guardrails, safe API errors, and health/analyze endpoints. The frontend now has a typed API client, health banner, persistent message AI fields, translation display/retry, translation read-aloud, and a tracker derived directly from stored message analyses. Phase 3 messages without AI fields remain valid and are retryable through the same analysis path.

The demo provider is the default when no key is configured. A configured Sarvam request stays on Sarvam and reports a safe failure instead of falling back to demo. Neither provider can create a final price or agreement field.

## Files added or extended

```text
Backend/
  .env.example
  README.md
  requirements.txt
  app/
    config.py
    languages.py
    main.py
    schemas.py
    prompts/extraction.py
    providers/base.py
    providers/demo.py
    providers/sarvam.py
    services/analysis.py
    services/verification.py
  scripts/check_sarvam.py
  tests/
    test_verification.py
    test_demo_provider.py
    test_sarvam_provider.py
    test_endpoints.py
Frontend/vite-project/
  vite.config.ts
  src/config/languages.ts
  src/features/ai/AiHealthBanner.tsx
  src/features/ai/useAiHealth.ts
  src/features/ai/useMessageAnalysis.ts
  src/features/conversation/ConversationFeed.tsx
  src/features/conversation/SessionControls.tsx
  src/features/conversation/SessionDetails.tsx
  src/features/tracker/NegotiationTracker.tsx
  src/features/tracker/deriveNegotiationState.ts
  src/pages/NegotiationWorkspace.tsx
  src/repositories/sessionRepository.ts
  src/services/aiClient.ts
  src/styles/app.css
  src/types/analysis.ts
  src/types/session.ts
```

No dependency was added for Phase 4. The existing plain CSS tokens and styles were extended.

## Data models and API

- `AnalyzeMessageRequest`: message id, speaker, original text, source and target BCP-47 language tags, product/quantity/unit/optional starting-price context, and up to six recent messages.
- `AnalyzeMessageResponse`: `messageId`, active `mode`, independent translation and analysis results. Results include `provider`, `simulated`, safe `errorCode`, and status. Translation may be `done`, `not_needed`, or `failed`; analysis may be `done`, `unavailable`, or `failed`.
- Translation and analysis are optional fields on the existing persisted message, alongside `dismissedItemIds`. The original message fields are retained unchanged.
- `AnalysisEvent` includes type, optional amount and unit, evidence, verification and confidence. `AnalysisTerm` includes kind, evidence and verification. No finality/agreement field exists.
- Health returns only status, mode, and configured model names; it does not return credentials.

The response includes the provider name explicitly so each translation can be labelled accurately. Failed translation and extraction are independent. The backend also skips translation when source and target tags match.

## Sarvam contract and language mapping

The implementation follows the API facts in the supplied Phase 4 specification: `api-subscription-key` authentication; `POST /translate` with explicit source/target codes, configured model/mode and international numerals; and `POST /v1/chat/completions` using `choices[0].message.content`, JSON schema output and one markdown-fence parse retry. It applies one retry for 429/5xx, a configured timeout, and safe upstream error mapping.

The six Phase 3 BCP-47 tags match the Sarvam codes exactly: `hi-IN`, `mr-IN`, `bn-IN`, `ta-IN`, `te-IN`, and `en-IN`. The frontend uses an explicit mapping from its internal short codes to those tags. The facts above were taken from the user-supplied specification; no live Sarvam call or independent live API verification was performed. Model availability and provider limits may change.

## Decisions where the spec left choices

- `AI_PROVIDER=demo` forces demo; otherwise no key selects demo and a configured key selects Sarvam.
- Demo translation uses a small normalized exact phrase table plus numeric price templates. Unsupported input returns `demo_phrase_unknown`; it is never presented as a translation.
- Provider selection is made in one config factory. Providers implement a shared translate/extract interface.
- Extraction errors are represented as failed analysis while translation can still succeed, and vice versa.
- The tracker is derived from message analysis only. Its buyer offer and seller counteroffer use the latest verified, non-dismissed price proposal with a numeric amount. Offers, terms, signals and clarifications link to their source messages. Acceptance is shown as a non-final signal.
- On desktop, the tracker appears beside session details. On mobile it is collapsed by default with a compact buyer/seller offer summary.
- `Backend/scripts/check_sarvam.py` was implemented but intentionally not run because there is no API key and real provider checks are not authorized here.

## Verification

Frontend commands were run from `Frontend/vite-project`:

| Command | Result | Output |
|---|---|---|
| `./node_modules/.bin/tsc -b` | PASSED | Exit 0, no output |
| `npm run lint` | PASSED | `oxlint`, exit 0, no diagnostics |
| `npm run build` | PASSED | Vite 8.4.0; 62 modules transformed; build completed in 469 ms |

Final bundle sizes:

| Asset | Raw | Gzip |
|---|---:|---:|
| `dist/index.html` | 0.70 kB | 0.41 kB |
| CSS | 27.56 kB | 5.98 kB |
| JavaScript | 318.31 kB | 97.96 kB |

Backend checks from `Backend/`:

- `python -m unittest discover -v` was attempted. It ran four test modules, but each failed during import: `ModuleNotFoundError: No module named 'pydantic'` in the demo, Sarvam and verification modules, and `ModuleNotFoundError: No module named 'fastapi'` in endpoint tests. Backend tests are **NOT TESTED**. No package installation was attempted.
- `python -m compileall -q app tests scripts` exited 0. This checks Python syntax only; it is not a test pass.
- `npm run preview -- --host 127.0.0.1 --port 4174` could not start: `listen EPERM: operation not permitted 127.0.0.1:4174`. No local HTTP route checks or browser checks could be performed.

## Acceptance criteria results

| # | Result | Evidence / limitation |
|---:|---|---|
| 1 | NOT TESTED | Backend startup could not be exercised because the active Python lacks required packages. Config selects demo without a key by inspection. |
| 2 | NOT TESTED | Health implementation and fake-key test exist, but endpoint tests could not import. |
| 3 | NOT TESTED | Pydantic validation and request-size middleware are implemented; endpoint tests could not run. |
| 4 | NOT TESTED | Verification tests were authored; missing pydantic prevented execution. |
| 5 | NOT TESTED | Demo implementation and tests were authored; missing pydantic prevented execution. |
| 6 | NOT TESTED | Sarvam `MockTransport` tests were authored; missing pydantic prevented execution. No real Sarvam behavior was tested. |
| 7 | NOT TESTED | Independent result handling is implemented; endpoint tests could not run. |
| 8 | NOT TESTED | No-fallback path and test are implemented; endpoint tests could not run. |
| 9 | NOT TESTED | Safe logging and a capture test are implemented; endpoint tests could not run. |
| 10 | NOT TESTED | Browser health banner states are implemented; no browser/backend was available. |
| 11 | NOT TESTED | Save-first flow, retry by message id and in-flight guard are implemented; no browser run. |
| 12 | NOT TESTED | Demo labeling and honest unknown-phrase text are implemented; no browser/backend run. |
| 13 | NOT TESTED | Same-language handling is implemented server-side; endpoint test could not run. |
| 14 | NOT TESTED | Offline detection and retryable “Waiting for internet” state are implemented; no browser run. |
| 15 | NOT TESTED | Pending messages are retryable on workspace load by implementation; no browser refresh test. |
| 16 | NOT TESTED | Tracker derives offers separately by speaker and records sources; scripted sequence is documented. Browser/API execution unavailable. |
| 17 | NOT TESTED | Unverified suggestions are routed to Needs check and do not update offers by implementation; verification tests unavailable. |
| 18 | NOT TESTED | No final price/agreement state is modeled; acceptance is displayed as “Possible acceptance. Not final.” Browser check unavailable. |
| 19 | NOT TESTED | Dismissal is persisted in the message repository and shown in Dismissed; no browser persistence check. |
| 20 | NOT TESTED | AI fields are optional and legacy messages route to Translate/retry; no browser compatibility check. |
| 21 | NOT TESTED | Translation Listen, original Listen, matching-voice check and read-aloud toggle are implemented; browser speech behavior unavailable. |
| 22 | PASSED | Static review: no `any` in `src`, UI components do not call `fetch` or `localStorage`, no frontend dependencies added, language tags come from config. |
| 23 | NOT TESTED | Frontend type check, lint and build passed. Backend unittest discovery failed at imports due missing `pydantic` and `fastapi`. |
| 24 | PASSED | No Phase 5+ feature or Docker configuration was added. |

## Known limitations

- Clarification text is English only.
- Extracted terms are shown in the speaker's language; they are not translated.
- The demo phrase table is small and only handles its documented phrases and price templates. It was written by an AI assistant and has **not** been reviewed by a native speaker.
- The demo's extraction is heuristic. Amounts expressed only as number words are not parsed and remain unverified or absent.
- The Sarvam provider has only been tested against mocked responses in the authored tests, but those tests could not be run in this environment. All real-Sarvam behavior is **NOT TESTED** until the owner runs `python scripts/check_sarvam.py` with a key and network access.
- Sarvam model names, API behavior and limits may change.
- Backend runtime/tests and browser-dependent responsive, Indic rendering, keyboard, tracker and voice checks remain unverified here.

## Handover checklist

- [ ] Backend dependencies available in `Backend/.venv`; run `python -m unittest discover -v` from `Backend/`.
- [ ] Add `SARVAM_API_KEY` to `Backend/.env`, restart the backend, and run `python scripts/check_sarvam.py` once.
- [ ] **Real Sarvam translation and extraction: NOT TESTED.**
- [ ] Check that the UI says “Sarvam AI connected”, a Hindi-to-Marathi message translates, its badge says “Sarvam AI”, and the tracker detects a price.
- [ ] Manually check responsive layouts, Indic script rendering, keyboard focus, and available speech voices in a browser.

No Phase 5+ features were implemented.
