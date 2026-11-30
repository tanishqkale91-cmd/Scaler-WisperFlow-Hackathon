# PHASE 5: DEAL SUMMARY, REVIEW AND MUTUAL CONFIRMATION

Project: BHASHINI Negotiation Engine
Prerequisite: Phase 4 (AI and Negotiation Intelligence) is implemented.

This is the authoritative specification for Phase 5. Implement Phase 5 ONLY. Follow `AGENTS.md` for the permanent rules.

Phase 5 turns a finished conversation into a structured deal, lets both people review and edit its terms, and records each person's explicit confirmation. It is the product's central trust feature: **a deal is never final unless BOTH buyer and seller explicitly confirm the exact same terms.**

---

## 1. Environment rules

- The sandbox has no network. Do NOT run `npm install` or `pip install`. Do not add frontend or backend dependencies.
- Frontend: plain CSS with existing tokens. Backend: only `fastapi`, `uvicorn`, `httpx`, `pydantic` plus the standard library.
- **Unit tests for the frontend logic:** if `vitest` is already listed in `Frontend/vite-project/package.json` devDependencies, write unit tests for the pure deal logic (section 6.8) and add a `"test": "vitest run"` script if missing. If `vitest` is not installed, do not install it. Write the pure logic so it is easy to test, list the exact test cases in the report, and mark them NOT TESTED.
- Backend tests use `unittest` plus `TestClient`, as in Phase 4. If packages are missing in your sandbox, report that and mark them NOT TESTED. Do not claim they pass.
- No real Sarvam calls. Mock them.

---

## 2. Carry-over fixes from Phase 4 (do these first)

1. **Pointless Retry.** When a translation fails with `demo_phrase_unknown`, hide the Retry button (retrying can never succeed). Instead say "Demo mode can only translate a few sample phrases. Try one of the sample phrases." Keep Retry for network, timeout, rate-limit and other transient errors.
2. **Tracker header.** The "Negotiation tracker" title and the "Conversation aid" label are cramped and wrap awkwardly on the desktop side panel. Fix the layout so they do not collide at any width.
3. **Dead-end ended state.** Phase 3 ends a negotiation with only "Back to home". Phase 5 replaces this dead end (section 3.1).

---

## 3. Scope

### 3.1 Finishing the conversation and creating the deal

- Replace the workspace "End" control with **"Finish and review deal"**. Keep the two-step inline confirmation: "Finish the conversation and review the deal? You will not be able to add more messages." with "Yes, finish" and "Keep going". No `window.confirm`.
- On confirm, atomically: set the session status to `ended` and create the deal draft (section 4). If either part fails to save, change nothing and show a clear error. Then navigate to the review page.
- **Existing ended sessions** (made in Phases 3 and 4) have no deal. In the ended state, show a **"Review deal"** button that creates the draft. If a deal already exists, show "Open deal" linking to the review page, or the agreement page once the deal is confirmed or rejected.
- Pause and resume are unchanged. There is no "end without a deal" button. Walking away is done through Reject in the review (section 3.5).

### 3.2 Routes

- `/negotiation/:sessionId/review` : Deal Review (edit, per-person review and confirmation).
- `/negotiation/:sessionId/agreement` : Agreement (read-only record and status).
- Unknown session, or a session with no deal, shows a friendly "not found" or "no deal yet" state with a link back to the workspace. Never crash.
- After both people confirm, navigate to the agreement page. A rejected deal also shows on the agreement page.
- Both pages survive refresh.

### 3.3 Draft generation (no silent decisions)

The draft is built from the session and the tracker. It is a **proposal for review**, never an agreement.

- Product, quantity and unit come from the session setup, marked source `setup`.
- **The final price is NOT pre-filled.** Show the tracker's latest verified buyer offer and latest verified seller counteroffer as read-only hints, each with its source message, plus the setup starting price (labelled context). The user must choose one of them with one tap ("Use buyer's offer", "Use seller's offer") or type their own price. A chosen value is marked source `conversation` (with message id) or `manual`.
- **Quality, payment, delivery, discounts and additional terms are empty by default.** The tracker's verified, non-dismissed terms of the matching kind are offered as suggestion chips ("Use this") that copy the evidence text into the field. Nothing is auto-filled. Unverified ("Needs check") and dismissed items are not offered as suggestions.
- Acceptance signals and clarification questions from the tracker are shown to the reviewer as read-only context ("Possible acceptance was mentioned in message 5. It is not a confirmation."). They never change any field.
- Empty optional fields display "Not specified" in every view, so both people can see what was never agreed.

### 3.4 Editable terms

Fields:

| Field | Required to confirm | Rules |
|---|---|---|
| Product or service | Yes | 1 to 60 chars, any script |
| Quantity | Yes | > 0, max 1,000,000, up to 3 decimals |
| Unit | Yes | From the unit config |
| Price per unit (INR) | Yes | > 0, max 1,000,000, up to 2 decimals |
| Total amount | Calculated, read-only | See money rules |
| Quality | No | Text, max 200 chars |
| Payment | No | Text, max 200 chars |
| Delivery | No | Text, max 200 chars |
| Discounts | No | Text, max 200 chars |
| Additional terms | No | Text, max 300 chars |

- Reuse the Phase 2 validation approach (pure functions, plain messages, error summary, `aria-invalid`, focus handling, `inputmode="decimal"`).
- Each text term records the **language it is written in** (`languageCode`). Default: buyer language, or the speaker's language for a suggestion chip. The editor can switch it between the buyer language and the seller language.
- Each field records its provenance: `setup`, `conversation` (with message id) or `manual`. Editing a field makes it `manual`.
- **Money rules.** Never use floating point for money. Compute the total with exact integer arithmetic (for example `BigInt` on price in paise times quantity in thousandths) and round half up to 2 decimals. Show the total with the rule stated ("Calculated from quantity and price, rounded to the nearest paisa"). Display with `Intl.NumberFormat("en-IN")` using ordinary digits (0 to 9), prefix ₹. The total is only shown when price and quantity are valid.
- A unit mismatch hint from the tracker (an offer in a different unit than the session unit) is shown next to the price chooser, so the reviewer converts consciously. Do not convert automatically.
- Editing is allowed while the deal is not confirmed and not rejected. Once Confirmed by Both, the terms are locked.

### 3.5 Review and confirmation

The review page shows the summary, then **two independent review sections**: one for the buyer, one for the seller.

- **Summary:** shown bilingually (section 3.6), with the deal status badge and the deal version.
- Each person's section contains:
  - The summary in that person's language.
  - A required checkbox "I have read these terms" (label shown in that person's language, see 3.6).
  - **Confirm** (disabled until the checkbox is ticked, required fields are valid, no translation is pending, and the deal is not locked).
  - **Request changes** with an optional short note (max 200 chars).
  - **Reject deal** with a two-step inline confirmation.
- When one person confirms, show a plain hand-over message: "Buyer has confirmed. Please hand the phone to the seller." Either person may go first. The sections are visually separate and each names who it is for.
- A confirmation stores the exact terms snapshot that person saw (see section 4). It is valid only while the current terms are identical to that snapshot.
- **Editing the terms in any way clears every existing confirmation** and records a history event stating which confirmations were cleared and why. The user is warned before saving an edit that will clear confirmations ("Changing the terms will remove the buyer's confirmation. Both people need to confirm again.").
- **Request changes** sets the deal to Changes Requested, records who asked and the note. It stays that way until the terms are edited and saved, which clears confirmations and returns the deal to Draft.
- **Reject** sets Rejected, records who rejected and the time. Rejected is final: no further edits or confirmations. Show a clear message and a link home.
- **Confirmed by Both** happens only when both confirmations match the current terms. The deal then locks and shows the agreement page.
- Double-click and repeat-tap protection on every action. Failed saves show an error and leave the previous state unchanged.
- State the honest scope on the page: "This is a record kept on this device. It is not a legal contract or a signature." Do not call it a contract or signed document anywhere in the UI.

### 3.6 Bilingual summary

- Show the structured summary in **buyer language and seller language** side by side on wide screens, stacked on mobile. If both languages are the same, show one version.
- **Field labels** ("Product", "Quantity", "Price per unit", "Total amount", "Quality", "Payment", "Delivery", "Discounts", "Additional terms", "Not specified", and the review button and checkbox texts) come from a centralized config such as `src/config/dealLabels.ts` for all six languages. These strings were written by an AI assistant and have NOT been reviewed by a native speaker. Mark this in a code comment and in the report, and show the English label in small text under each localized label as a fallback.
- Numbers, currency and units are shown with ordinary digits and the unit codes as configured.
- **Free-text terms** are shown in their original language, which is the authoritative record, and, when available, with a translation into the other language, labelled "Sarvam AI" or "Demo (simulated)". Translations are informational. Show this note: "Translations are AI-generated aids. The original words are the record."
- Translations are requested through the backend (section 5) after terms are saved. Items are independent: one failure does not block the others. Failures show "Not translated" with Retry (except `demo_phrase_unknown`, which explains the demo limit). The Confirm button is disabled while any translation is **pending**, so people confirm what they are looking at. A failed or unavailable translation does not block confirmation, because the original text remains.
- When terms are edited, their stale translations are discarded.
- Offline: editing and confirming still work. Translation is unavailable and shows "Needs internet".

### 3.7 Agreement page

- Shows the status badge using exactly these labels: **Draft, Awaiting Buyer, Awaiting Seller, Confirmed by Both, Changes Requested, Rejected**.
- Shows the bilingual summary, deal version, confirmation timestamps per person, and a compact **history** list (draft created, terms edited, confirmations cleared, confirmed, changes requested, rejected, with actor and time).
- For Confirmed by Both: a clear confirmation banner and the locked terms exactly as approved.
- **"Print or save as PDF"** button using `window.print()`, with a print stylesheet that hides navigation and controls and keeps both languages and the status readable.
- **"Copy summary text"** button: copies a plain-text summary containing both language versions and the status, using the Clipboard API with a safe fallback. Show success or failure plainly. (Many users share deals over messaging apps.)
- For non-final states, offer a link back to the review page.
- No server-side sharing links, no accounts, no signatures.

### 3.8 Persistence

- The deal is stored on the session through the repository interface (temporary localStorage implementation, Phase 6 replaces it).
- Extend `SessionRepository` with typed-result methods, for example `finishAndCreateDeal`, `updateDealTerms`, `recordConfirmation`, `requestDealChanges`, `rejectDeal`, `updateDealTranslations`. Each applies one change and appends the history event in the same write.
- Validate stored deals on read. A malformed deal is treated as missing, not a crash. Sessions without a deal (all earlier sessions) keep working.
- Never lose or silently overwrite data. Concurrent edits are not expected (one device), but each write must read the latest stored state first.

---

## 4. Data model (illustrative, refine and explain in the report)

```ts
type DealStatus = "draft" | "awaiting_buyer" | "awaiting_seller" | "confirmed" | "changes_requested" | "rejected";
type FieldSource = { kind: "setup" } | { kind: "conversation"; messageId: string } | { kind: "manual" };

interface DealTerms {
  product: { value: string; source: FieldSource };
  quantity: { value: number; source: FieldSource };
  unit: { value: UnitCode; source: FieldSource };
  pricePerUnit: { value: number | null; source: FieldSource | null };   // INR, null until chosen
  quality: TextTerm | null; payment: TextTerm | null; delivery: TextTerm | null;
  discounts: TextTerm | null; additional: TextTerm | null;
}
interface TextTerm { text: string; languageCode: LanguageCode; source: FieldSource; translation?: TermTranslation }

interface Confirmation { by: Speaker; at: string; termsVersion: number; termsSnapshot: string } // canonical JSON of the confirmed terms
interface Deal {
  id: string; sessionId: string; version: number; createdAt: string; updatedAt: string;
  terms: DealTerms;
  confirmations: { buyer: Confirmation | null; seller: Confirmation | null };
  changeRequest: { by: Speaker; note: string | null; at: string } | null;
  rejection: { by: Speaker; at: string } | null;
  history: DealEvent[];
}
// status is DERIVED by a pure function, never stored.
```

- `version` increments on every terms change. `termsSnapshot` is a canonical JSON string (stable key order) of the terms **including original texts and the languages they are written in**. A confirmation is valid only if its snapshot equals the canonical snapshot of the current terms.
- Do not use `crypto.subtle` hashing. It is unavailable on non-secure connections. Canonical string comparison is enough.
- Status derivation: `rejected` if a rejection exists; else `changes_requested` if an open change request exists; else `confirmed` if both confirmations are valid; else `awaiting_seller` if only the buyer is valid; `awaiting_buyer` if only the seller is valid; else `draft`.
- Add `deal?: Deal` to the session. No other session changes. Backward compatibility with sessions that have no deal is required.

---

## 5. Backend extension

Add `POST /api/translate-text` for short free-text terms:

```json
{
  "items": [ { "id": "quality", "text": "Grade A onions" } ],
  "sourceLanguageCode": "hi-IN",
  "targetLanguageCode": "mr-IN"
}
```

Response: for each item `{ id, status: "done" | "not_needed" | "failed", text, simulated, provider, errorCode }`, plus top-level `mode`.

- Validation: 1 to 6 items, each 1 to 300 characters, ids bounded, language codes from the six-language allowlist, bodies size-limited, unknown fields rejected. Reuse the Phase 4 provider interface, mode selection, retry, timeout and safe error mapping.
- Items fail independently. Same language returns `not_needed` without calling a provider.
- Sarvam failures never fall back to demo output. Demo mode returns `demo_phrase_unknown` for unknown text and never fake translations.
- **Never log term text or keys.**
- Add `unittest` tests: success, per-item failure, same language, validation rejections, no fallback to demo, no logging of text. Mock Sarvam with `httpx.MockTransport`.
- Update `Backend/README.md` (endpoint list and demo limits). Do not change `requirements.txt`.

---

## 6. Frontend architecture

6.1 Deal logic is **pure TypeScript modules**, separate from React: money (`computeTotal`), validation, canonical snapshot, status derivation, draft building from session and tracker, and state transitions (edit clears confirmations, confirm, request changes, reject). The repository calls these and persists.

6.2 Components: `DealReviewPage`, `DealSummary` (bilingual), `TermsEditor`, `PriceChooser`, `PartyReview` (per person), `StatusBadge`, `AgreementPage`, `DealHistory`, `DealActions` (print, copy).

6.3 UI never reads `localStorage` or `fetch` directly. It uses the repository interface and a typed client method for `/api/translate-text`.

6.4 Language and unit labels come from config. No hardcoded Indic strings in JSX outside `dealLabels.ts` and existing language config.

6.5 TypeScript strict, no `any`, no new dependencies.

6.6 Accessibility: status badges have text, not colour alone; error summary and focus handling as in Phase 2; each action button has a clear accessible name that includes who it is for ("Confirm as seller"); live region announces confirmations and status changes; 44px targets; visible focus; WCAG AA.

6.7 Design: light theme, existing tokens, mobile-first. The money total and the status are the most prominent elements. Keep it calm, plain-language and uncluttered. Respect `prefers-reduced-motion`. Include print CSS.

6.8 **Pure logic that must be unit-testable** (write tests if vitest exists): total calculation and rounding (including 3-decimal quantities and 2-decimal prices, large values, and a case where floating point would be wrong, such as 0.1 and 0.2 style amounts), canonical snapshot stability (key order, equal terms give equal snapshots, any change gives a different one), status derivation for every state and transition, edit-clears-confirmations, confirmation validity after edit, reject finality, locked terms after confirmed, draft building never pre-filling price or terms, suggestion filtering excludes unverified and dismissed items, backward compatibility for sessions without a deal.

---

## 7. Out of scope (do not build)

IndexedDB, service worker or PWA, offline sync queue, history page, Docker files, server-side storage or sharing links, accounts, OTP, identity verification, digital signatures, legal contract language, PDF generation libraries, spoken (text-to-speech) summaries, mid-session language change, new-negotiation-from-deal, any Phase 6+ feature.

Do not create empty folders or placeholder files for later phases.

---

## 8. Acceptance criteria

**Flow**
1. "Finish and review deal" asks for confirmation, then ends the session, creates a draft and opens the review page, atomically. A save failure changes nothing and shows an error.
2. An already-ended Phase 3 or 4 session shows "Review deal" and can create a draft.
3. Refreshing the review and agreement pages keeps all data. A session without a deal shows a friendly state.

**Draft and terms**
4. The price is not pre-filled. Buyer and seller offers appear as hints with sources, and one tap fills the price with the right source tag.
5. Quality, payment, delivery, discounts and additional terms start empty. Suggestion chips come only from verified, non-dismissed tracker terms.
6. Validation rejects bad quantity, price, over-length text and empty required fields, with accessible errors.
7. The total is exact, labelled as calculated, and correct for the tricky cases in 6.8.
8. Empty optional terms display "Not specified" everywhere.

**Bilingual**
9. The summary shows both languages (one when the same). Localized labels come from config with the English fallback line. The unreviewed-text warning is in code and report.
10. Free-text terms show the original and, when available, a labelled translation. Failures show "Not translated". `demo_phrase_unknown` shows the demo limitation. Confirm is blocked only while a translation is pending.

**Confirmation**
11. Each person confirms independently via their own section, checkbox and button. The hand-over message appears after the first confirmation.
12. Editing any term clears all confirmations, records a history event, and warns before saving.
13. Confirmed by Both occurs only when both confirmations match the current terms. Terms then lock.
14. Request changes sets Changes Requested with the actor and note. Saving edited terms returns the deal to Draft.
15. Reject needs a two-step confirmation, is final, and records who and when.
16. Status labels are exactly Draft, Awaiting Buyer, Awaiting Seller, Confirmed by Both, Changes Requested, Rejected.
17. The UI never claims a signed contract or legal validity, and states that it is a local record.
18. Acceptance signals from conversation never confirm anything or change fields.

**Agreement page**
19. Shows status, bilingual summary, version, timestamps and history.
20. "Print or save as PDF" produces a readable print layout. "Copy summary text" copies both languages and status, or reports failure.

**Robustness**
21. Double-clicking Confirm, Reject or Save creates one change. Save failures leave state unchanged and show an error.
22. Offline: editing and confirming work, translation shows "Needs internet".
23. Backend `/api/translate-text` behaves as in section 5, with tests.
24. Type check, lint, build pass. Backend unittest passes. Unit tests pass if vitest exists. No new dependencies, no `any`, no direct `fetch` or storage in UI components.
25. Carry-over fixes done (Retry hidden for `demo_phrase_unknown`, tracker header, ended state no longer a dead end).
26. No Phase 6+ feature exists.

---

## 9. Verification (run each, do not assume)

1. Frontend type check, lint, build with real output and bundle sizes.
2. Frontend unit tests if vitest exists. Otherwise list the test cases and mark NOT TESTED.
3. Backend `python -m unittest discover` with real output, or NOT TESTED with the exact reason.
4. Browser checks only if a browser and backend are actually available. Stubbed checks must use a temporary build, be fully reverted, and be labelled "PASSED (stubbed)". Mocked backend checks are "PASSED (mocked)".
5. Do not fabricate results. Anything not run is NOT TESTED.

---

## 10. Independent review (separate pass)

Check as a skeptic: any path where a deal can become Confirmed with only one person's consent, a confirmation that survives an edit, a field silently filled from AI output, an unverified or dismissed term offered as a suggestion, a price pre-filled without the user choosing, floating-point money, a confirmed deal that can still be edited, labels that imply a legal contract, demo output shown as real AI, silent fallback after a Sarvam failure, term text or keys in logs, UI touching `fetch` or storage directly, hardcoded Indic strings in JSX, dead buttons, data loss on save failure. Fix issues and re-run affected checks.

---

## 11. Report

Write `PHASE_5_REPORT.md`: summary and file tree; final data models and API shapes with changes from the illustrative ones; decisions made where the spec left a choice; a results table for every acceptance criterion (PASSED, PASSED (mocked), PASSED (stubbed), FAILED, NOT TESTED, with evidence); the list of unit test cases (run or not run); known limitations; handover notes for Phase 6.

State these limitations honestly: confirmations are made on a shared device with no identity verification, so one person could confirm for both; localized labels are AI-written and unreviewed by a native speaker; translations of terms are AI aids; the record lives in this browser only (localStorage) until Phase 6; unit names are shown as codes, not localized.

## 12. Stop

When the report is written, STOP. Do not begin Phase 6.
