# Phase 2 Report: Negotiation Setup

## Summary

Implemented the Phase 2 setup flow and session readback using the existing React, TypeScript, Vite, CSS tokens, and shared primitives. No dependencies were added and no `npm install` command was run.

Updated `agents.md` to remove its outdated Tailwind requirement. Phase 1 uses plain CSS, so Phase 2 continues that styling approach and reuses its CSS tokens and components. Tailwind is not used because it is not part of the existing project and adding it would conflict with the no-dependencies instruction.

## Files added or changed

- `agents.md` — updated the stack line to describe the existing CSS approach.
- `src/App.tsx` — routes `/setup` to the real setup page and adds `/negotiation/:sessionId`.
- `src/components/layout/Footer.tsx` — removed the duplicate internal phase label.
- `src/content/site.ts` — updated setup page copy and removed the phase label value.
- `src/styles/app.css` — moved the navbar switch to a single 900px breakpoint and added setup and workspace styling.
- `src/config/units.ts` — typed centralized unit list.
- `src/features/setup/validation.ts` — pure input normalization and validation.
- `src/pages/SetupPlaceholder.tsx` → `src/pages/SetupPage.tsx` — replaced the Phase 1 placeholder with the setup form.
- `src/pages/NegotiationWorkspace.tsx` — read-only session summary and not-found state.
- `src/repositories/sessionRepository.ts` — repository interface and temporary localStorage implementation.
- `src/types/session.ts` — typed session model, runtime record validation, and session ID generation.

## Final session model

The final model follows the illustrative Phase 2 shape: buyer and seller names/language codes, item product/quantity/unit, optional INR starting price with per-unit marker and source, ID, and ISO timestamps. `LanguageCode` and `UnitCode` derive from their configuration modules. No model for messages, offers, deal state, or agreement state was added.

## Decisions where the spec allowed a choice

- A selected price source with a blank starting price is ignored; the saved session has `startingPrice: null`.
- The localStorage repository is explicitly temporary and marked for replacement with IndexedDB in Phase 6.
- Navbar behavior switches at 900px: hamburger below or at the breakpoint, inline links above it.
- Product and name length checks count Unicode code points after whitespace normalization, so Indic text is measured more naturally than UTF-16 code units.

## Acceptance results

| # | Result | Evidence |
|---|---|---|
| 1 | PASSED | Browser opened `/setup` and showed the required form fields and sections. |
| 2 | PASSED | Empty submission showed the summary, focused it, and set `aria-invalid` plus `aria-describedby` on all five required fields. |
| 3 | PASSED | Browser submission rejected quantity `0`, `-1`, alphabetic text, exponent notation, and `1.0001`; price `-1` and `1.234` were rejected. |
| 4 | PASSED | Missing price source showed an error. A selected source with a cleared price saved without a starting price. |
| 5 | PASSED | Browser-created and read-back product text in Devanagari, Bengali, Tamil, and Telugu. |
| 6 | PASSED | Same-language selection showed the non-blocking note; a keyboard-submitted same-language session succeeded. |
| 7 | PASSED | Valid submission saved a session and navigated to its `/negotiation/<id>` URL. |
| 8 | PASSED | Workspace readback showed names/default labels, language names, product, quantity/unit, and starting price/source when present. |
| 9 | PASSED | Reloading a created workspace retained its session summary. |
| 10 | PASSED | An unknown session ID rendered “Negotiation not found” with a setup link. Malformed stored data was not separately injected in the browser. |
| 11 | PASSED | Temporarily built a test version whose repository save throws. Browser stayed on `/setup` and showed “Could not save this negotiation on this device.” The simulation was reverted before the final build. |
| 12 | NOT TESTED | A browser double-click reached one workspace URL, and the form has a synchronous repeat-submit guard. The browser integration did not expose a way to verify the exact number of saved records. |
| 13 | NOT TESTED | Requested 360/390/768/1024/1280px viewport checks could not be completed: the browser viewport override remained at 828px for each requested size. At 828px, the hamburger was visible and the inline panel was closed. |
| 14 | PASSED | Footer browser text contains “Prototype in development” and no phase label. |
| 15 | NOT TESTED | Keyboard-only completion succeeded in the browser. The 360px horizontal-scroll check could not be measured because the viewport override did not apply. |
| 16 | PASSED | Strict TypeScript check, lint, and production build all exited successfully; no dependency changes were made. |
| 17 | PASSED | Phase 2 contains no conversation, microphone, translation, offer tracking, deal confirmation, history, backend, or Phase 3+ implementation. |

## Verification

Commands were run from `Frontend/vite-project`:

- `./node_modules/.bin/tsc -b --pretty false` — exit 0, no diagnostics.
- `npm run lint` — exit 0; `oxlint` reported no warnings or errors.
- `npm run build` — exit 0; Vite transformed 48 modules.

Final production bundle sizes:

- `dist/index.html`: 0.70 kB (gzip 0.40 kB)
- CSS: 16.84 kB (gzip 4.10 kB)
- JavaScript: 288.16 kB (gzip 89.92 kB)

`npm run preview -- --host 127.0.0.1` started at `http://127.0.0.1:4173/`. Browser navigation rendered the expected content at `/`, `/setup`, `/negotiation/any-id`, and `/unknown-route`. Shell requests were blocked by the sandbox’s local socket permission, so numeric HTTP status codes were not captured.

## Known limitations

- Browser verification could not cover the five requested exact viewport widths or horizontal overflow at 360px because the viewport control stayed at 828px.
- The exact stored-record count after a double-click was not observable through the available browser integration.
- Malformed stored JSON/records were not manually injected; repository read paths catch parse/storage errors and filter records through the session validator, but that behavior was not independently browser-tested.
- localStorage is temporary and device-local; Phase 6 should replace its implementation with IndexedDB behind `SessionRepository`.

## Notes for later phases

- Phase 3 should read the session through `SessionRepository` and build the conversation UI without treating `startingPrice` as an offer.
- Phase 6 should replace `LocalStorageSessionRepository` with IndexedDB while preserving the interface and the saved session model.

No Phase 3 or later features were implemented.
