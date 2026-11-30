# Phase 3 Report: Live Conversation

## Summary

Implemented the live conversation workspace using the existing React, strict TypeScript, Vite, plain CSS tokens, and shared primitives. No dependencies were added and no install command was run. Messages are persisted as entered; speech recognition can only populate the composer, and a person must review and send each message.

## Files added or changed

- `src/types/session.ts` — message, speaker, input method, status, state update, and typed repository result models; legacy session normalization.
- `src/repositories/sessionRepository.ts` — typed success/failure results for every repository operation; message append and session state updates in localStorage.
- `src/config/languages.ts` — central BCP-47 lookup helper.
- `src/config/speakers.ts` — centralized buyer/seller labels and fallback names.
- `src/features/conversation/ConversationComposer.tsx` — typing composer, length limit, send shortcuts, voice transcript review, and explicit send.
- `src/features/conversation/ConversationFeed.tsx` — chronological original-message feed, live turn announcement, scroll-to-newest, and optional playback controls.
- `src/features/conversation/SessionControls.tsx` — turn selection, pause/resume, and inline end confirmation.
- `src/features/conversation/SessionDetails.tsx` — read-only details panel, open on desktop and collapsed by default on mobile.
- `src/features/voice/recognitionProvider.ts` — voice provider interface and Web Speech recognition adapter.
- `src/features/voice/useVoiceRecognition.ts` — recognition lifecycle, browser/network checks, and plain-language errors.
- `src/features/voice/speechProvider.ts` — speech output interface and browser SpeechSynthesis adapter.
- `src/pages/NegotiationWorkspace.tsx` — workspace composition, message persistence, and session state handling.
- `src/pages/SetupPage.tsx` — initializes new sessions with active/buyer/empty-message state and displays typed repository save errors.
- `src/styles/app.css` — conversation workspace styles using existing tokens.
- `PHASE_3_REPORT.md` — this report.

The prototype status is now in the workspace session bar instead of the heading below the sticky navbar. The existing navbar CSS shows either inline navigation or the hamburger menu at a time (the 900px breakpoint); it required no additional code change.

## Final session and message model

`NegotiationSession` retains the Phase 2 parties, languages, item, optional starting-price context, and timestamps. It now also has `status: active | paused | ended`, `activeSpeaker: buyer | seller`, and `messages: NegotiationMessage[]`.

Each `NegotiationMessage` stores its ID, repository-assigned sequence, speaker, original text, original language code, input method (`text | voice`), and ISO creation time. Message text is trimmed at its edges when saved; internal whitespace is retained. Messages contain no translation, offer, deal, or agreement fields.

Repository methods return typed success/failure results. Message append checks session status and text length, assigns the next sequence, persists the message and next speaker together, and reports storage errors without adding a ghost message. UI sends are guarded against duplicate submission.

## Phase 2 backward compatibility

The runtime session validator accepts Phase 2 records without the Phase 3 fields. `normalizeNegotiationSession` supplies `status: active`, `activeSpeaker: buyer`, and `messages: []` on read. Existing setup saves initialize those fields explicitly. The existing session storage key is retained, so prior records remain in the same localStorage collection.

## Decisions where the spec allowed a choice

- The composer stays in document flow instead of overlaying the message feed; the sticky navbar and composer therefore do not cover messages.
- The mobile details panel uses native `<details>` behavior and starts collapsed; the panel starts open above the mobile breakpoint.
- Speech playback requires an exact configured BCP-47 language-tag match. Without one, the message explains that no voice is installed on the device.
- Browser speech recognition and playback are behind provider interfaces so later providers can replace them without making UI components call browser APIs directly.
- localStorage remains the temporary Phase 2 repository. Every public storage operation now reports typed failure rather than treating a failed read as an empty successful result.

## Acceptance results

The required preview server could not bind in this sandbox (`npm run preview -- --host 127.0.0.1` returned `listen EPERM`). A shell request to the existing localhost port was also blocked from opening a socket. A browser tab could display a page at `127.0.0.1:4173`, but I could not establish that it served the just-built bundle, so it was not used as evidence for Phase 3 behavior. No voice or save-failure stubs were run.

| # | Result | Evidence |
|---|---|---|
| 1 | NOT TESTED | Legacy Phase 2 record compatibility was implemented in the normalizer but not exercised in a browser. |
| 2 | NOT TESTED | Buyer send, stored language, turn switch, and announcement were not browser-tested. |
| 3 | NOT TESTED | Seller reply and persisted sequence order were not browser-tested. |
| 4 | NOT TESTED | Empty, whitespace-only, and over-limit send behavior was not browser-tested. |
| 5 | NOT TESTED | Devanagari, Bengali, Tamil, and Telugu message entry/display was not browser-tested. |
| 6 | NOT TESTED | Refresh persistence and message order were not browser-tested. |
| 7 | NOT TESTED | Double-click send behavior was not browser-tested. |
| 8 | NOT TESTED | Save-failure behavior was not exercised; no stub was used. |
| 9 | NOT TESTED | Manual speaker switching was not browser-tested. |
| 10 | NOT TESTED | Pause/resume controls and persistence across refresh were not browser-tested. |
| 11 | NOT TESTED | End confirmation and persisted ended state were not browser-tested. |
| 12 | NOT TESTED | Real microphone recognition, transcript insertion, and manual send were not tested; no stub was used. |
| 13 | NOT TESTED | Runtime recognition language selection was not browser-tested. |
| 14 | NOT TESTED | Voice error states were not exercised; no stub was used. |
| 15 | NOT TESTED | Unsupported-recognition browser behavior was not browser-tested. |
| 16 | NOT TESTED | Speech playback, language voice matching, and playback cancellation were not browser-tested. |
| 17 | NOT TESTED | Sticky-header overlap, 360px horizontal overflow, and long-message wrapping were not measured in the built app. |
| 18 | NOT TESTED | A complete keyboard-only exchange was not browser-tested. |
| 19 | PASSED | `./node_modules/.bin/tsc -b --pretty false` exited 0 with no diagnostics; `npm run lint` exited 0 with no warnings/errors; `npm run build` exited 0. No dependency was added. Bundle sizes are listed below. |
| 20 | PASSED | Source review found no translation implementation, offer tracking, deal summary/confirmation, WisprFlow code, or other Phase 4+ feature. The UI displays the required notice that translation is unavailable. |

## Verification and bundle sizes

Commands were run from `Frontend/vite-project`:

- `./node_modules/.bin/tsc -b --pretty false` — exit 0, no diagnostics.
- `npm run lint` — exit 0; `oxlint` reported no warnings or errors.
- `npm run build` — exit 0; Vite transformed 56 modules.

Final production bundle sizes:

- `dist/index.html`: 0.70 kB (gzip 0.40 kB)
- CSS: 24.16 kB (gzip 5.42 kB)
- JavaScript: 303.19 kB (gzip 94.06 kB)

`npm run preview -- --host 127.0.0.1` could not start because the sandbox denied binding to `127.0.0.1:4173` with `EPERM`. The browser-dependent acceptance checks above are therefore **NOT TESTED**.

## Known limitations

- Web Speech API support varies by browser and language, requires internet, and requires HTTPS or localhost. Real microphone and speech playback behavior were not tested.
- Voice and save-failure UI states were not stubbed in a temporary build.
- localStorage is device-local and temporary; Phase 6 should replace it with IndexedDB behind `SessionRepository`.
- Responsive layout at 360/390/768/1280px, Indic script rendering, and keyboard-only checks remain NOT TESTED.

## Notes for later phases

- Phase 4 translation and extraction can attach around the original-message record and feed while preserving the original text.
- Phase 6 can replace the localStorage repository behind the existing typed repository interface. A different voice provider can implement `VoiceRecognitionProvider`; speech output can be replaced through `SpeechOutputProvider`.

No Phase 4+ features were implemented. Phase 3 is complete; stopping here as requested.

## Patch

Speech output now normalizes BCP-47 tags by lowercasing and replacing underscores with hyphens, prefers exact matches, then falls back to the primary language subtag. Verification: `tsc -b --pretty false` passed; `npm run lint` passed; `npm run build` passed (56 modules; JS 303.29 kB, CSS 24.16 kB, HTML 0.70 kB).
