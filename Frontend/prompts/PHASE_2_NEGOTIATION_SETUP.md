# PHASE 2: NEGOTIATION SETUP

Project: BHASHINI Negotiation Engine
App location: `Frontend/vite-project`
Prerequisite: Phase 1 (Foundation and Homepage) is complete.

This is the authoritative specification for Phase 2. Implement Phase 2 ONLY. Follow `AGENTS.md` for the permanent rules.

---

## 1. Goal

A user can open `/setup`, describe the negotiation (who speaks which language, and what is being traded), submit a validated form, and land on a workspace page for the newly created session. The session is saved so the workspace can read it back.

The actual conversation interface is Phase 3. In this phase the workspace route is an honestly labelled placeholder that shows the saved session details. That readback proves session creation works end to end.

---

## 2. Carry-over fixes from Phase 1 (do these first)

1. **Navbar bug.** At roughly 830px width the hamburger button and the full desktop links are visible at the same time. Show either the hamburger menu or the inline links, never both. Choose one breakpoint and verify at 360, 390, 768, 1024 and 1280px.
2. **Footer label.** The footer shows "Phase 1 · Foundation and homepage". Remove internal phase labels from user-facing UI. "Prototype in development" is enough.
3. Replace the Phase 1 `/setup` placeholder content with the real form. Keep the "Prototype in development" indicator somewhere unobtrusive.

---

## 3. Scope (build only this)

### 3.1 Setup form (`/setup`)

Fields, in this order:

| Field | Required | Notes |
|---|---|---|
| Buyer name | No | Max 50 chars |
| Seller name | No | Max 50 chars |
| Buyer language | Yes | Select from language config |
| Seller language | Yes | Select from language config |
| Product or service | Yes | Free text, 1 to 60 chars, any script allowed |
| Quantity | Yes | Number greater than 0, max 1,000,000, up to 3 decimal places |
| Unit | Yes | Select from a centralized unit config |
| Starting price (per unit) | No | Number 0 or more, up to 2 decimal places, in rupees |
| Who is this price from? | Only if a price is entered | Choice: "Buyer's budget" or "Seller's asking price" |

Decisions already made (do not change without asking):

- **Starting price is context, not an offer.** The handoff says buyer and seller offers must stay distinct. Because the price is ambiguous without a source, the user must say who it is from. Store it as `startingPrice` with a `source`. Do NOT treat it as an offer, counteroffer, or agreed price. Phase 4 decides how it feeds the tracker.
- **Same language for both parties is allowed**, with a short non-blocking note ("Both people selected the same language, so no translation will be needed"). It is useful for testing. It must not block submission.
- **Currency is INR only.** Show a fixed "₹" prefix. No currency selector.
- **No default languages.** The user must choose both. Show a clear "Select a language" empty option. Do not guess.
- Use native `<select>` elements for language and unit. They are accessible, light, and work on low-end phones. Each language option shows the native name and the English name, for example `हिन्दी (Hindi)`, rendered from the language config.

### 3.2 Centralized unit config

New module (for example `src/config/units.ts`) with typed units: `kg`, `quintal`, `tonne`, `piece`, `dozen`, `litre`, `bag`, `other`. Each has a code, English label, and a short display label. Do not hardcode units in JSX. Native-script unit labels are NOT required in this phase.

### 3.3 Validation

- Pure, typed validation functions in their own module, separate from React components (for example `src/features/setup/validation.ts`).
- Trim input and collapse repeated whitespace before validating and before saving.
- Validate on submit, and re-validate a field on blur after the first submit attempt. Do not show errors on a field before the user has interacted with it.
- Error messages are short, plain and specific (for example "Enter a quantity greater than 0"). No jargon.
- Accessibility for errors: an error summary at the top of the form after a failed submit, focus moved to that summary, each error linked to its field, `aria-invalid` and `aria-describedby` on invalid fields, error text not conveyed by colour alone.
- Number fields use `inputmode="decimal"` and a text input, not `type="number"`, to avoid spinner and locale issues on mobile. Accept digits and one decimal point only. Do not accept negative values, exponent notation or empty-but-whitespace values.
- Product text is rendered only as text (React escaping). Never use `dangerouslySetInnerHTML`.

### 3.4 Session model and creation

Typed model in its own module (for example `src/types/session.ts`):

```ts
interface NegotiationSession {
  id: string;
  createdAt: string;        // ISO timestamp
  updatedAt: string;        // ISO timestamp
  buyer:  { name: string | null; languageCode: LanguageCode };
  seller: { name: string | null; languageCode: LanguageCode };
  item:   { product: string; quantity: number; unit: UnitCode };
  startingPrice: { amount: number; currency: "INR"; perUnit: true; source: "buyer" | "seller" } | null;
}
```

This is illustrative. You may refine it, but explain every change in the report. Rules:

- No messages, offers, deal state, or agreement state in this phase.
- Generate the id with `crypto.randomUUID()` where available, with a safe fallback for older browsers.
- `LanguageCode` and `UnitCode` types derive from their config modules. No duplicate hardcoded unions.

### 3.5 Session storage (temporary, replaceable)

IndexedDB is a Phase 6 deliverable. Do not implement it now. Instead:

- Define a `SessionRepository` interface (for example `save`, `getById`, `list`) in its own module.
- Provide one implementation backed by `localStorage`, clearly commented as temporary and to be replaced by IndexedDB in Phase 6.
- UI code must depend only on the interface, so Phase 6 is a swap, not a rewrite.
- Wrap every storage call in try/catch. If storage is unavailable or full, show a clear error ("Could not save this negotiation on this device") and do NOT navigate as if it succeeded.
- Validate data read back from storage. If a stored record is malformed, treat it as missing rather than crashing.

### 3.6 Workspace placeholder route

- Add route `/negotiation/:sessionId`.
- Read the session from the repository by id.
- If found: show a clearly labelled placeholder ("The live conversation is coming in the next phase") plus a read-only summary of the saved session (names or "Not provided", both languages with native names, product, quantity and unit, starting price and its source if present).
- If not found or malformed: show a friendly "Negotiation not found" state with a link back to `/setup`. Do not crash.
- It must survive a browser refresh (the session is read from storage again).
- No microphone, no text input for messages, no fake chat UI, no disabled-looking conversation controls.

### 3.7 Navigation

- Submitting a valid form saves the session, then navigates to `/negotiation/<id>`.
- The "Start Negotiation" CTAs on the homepage and navbar continue to go to `/setup`.
- Use `useNavigate` with a normal push, so the browser back button returns to the form.
- Prevent double submission (disable the submit button while saving, and guard against repeat clicks).

---

## 4. Out of scope (do not build, stub or fake)

Microphone or Web Speech code, SpeechSynthesis, text input for messages, any translation, Sarvam or other AI code, demo AI engine, FastAPI backend, IndexedDB, service worker or PWA, offers or counteroffers tracking, deal summary, confirmation, history page, Docker files, new dependencies.

Do not create empty folders or placeholder files for later phases.

---

## 5. Design requirements

Same as Phase 1 and `AGENTS.md`:

- Light theme only, consistent spacing, one restrained accent colour, subtle borders.
- Mobile-first, single column on phones, 44px minimum tap targets, visible focus states.
- Labels always visible above fields. Do not use placeholder text as the label.
- Group the form into clear sections: "Who is negotiating", "What is being traded", "Starting price (optional)".
- Plain language for users with limited digital literacy. Short helper text under fields where needed (for example under starting price: "Only fill this if one of you already has a price in mind.").
- Primary submit button text: "Start negotiation". A secondary "Back to home" link.
- WCAG AA contrast. Respect `prefers-reduced-motion`.
- Layout must not break with long product names (use wrapping) or long Indic text.

---

## 6. Architecture rules

- Form UI, validation, session model, storage and config live in separate modules.
- Reuse existing primitives (Button, Container, Section, Card). Add form primitives only if needed (for example `Field`, `Select`, `TextInput`) and keep them small.
- TypeScript strict, no `any`.
- No new dependencies. If you believe one is needed, stop and ask. Do not run `npm install` unless explicitly told to.
- Inspect existing files before editing. Do not overwrite working code blindly.
- Never hardcode secrets. None are needed in this phase.

---

## 7. Acceptance criteria

1. `/setup` shows the real form. All fields behave as in section 3.1.
2. Submitting an empty form shows an error summary, focuses it, and marks each required field invalid.
3. Quantity rejects `0`, negative numbers, letters and more than 3 decimals. Price rejects negatives and more than 2 decimals.
4. A price entered without a source shows an error. A source with no price is ignored or cleared (state which behaviour you chose).
5. Product accepts Devanagari, Bengali, Tamil and Telugu text.
6. Both languages are required. Same language shows the note but does not block.
7. A valid submit creates a session, saves it, and navigates to `/negotiation/<id>`.
8. The workspace placeholder shows the saved details accurately.
9. Refreshing `/negotiation/<id>` still shows the session.
10. An unknown or malformed id shows the "not found" state, not a crash.
11. If `localStorage` throws, the user sees an error and is not navigated away.
12. Double-clicking submit creates only one session.
13. Navbar shows hamburger or inline links, never both, at 360, 390, 768, 1024 and 1280px.
14. Footer no longer shows internal phase labels.
15. No horizontal scroll at 360px. Keyboard-only completion of the whole form works.
16. `tsc`, lint and `npm run build` pass. No new dependencies.
17. No Phase 3+ features exist.

---

## 8. Verification (run each, do not assume)

1. Type check, lint (if configured), `npm run build`. Report real output and bundle sizes.
2. Walk through acceptance criteria 1 to 12 in a browser if one is available. If not, mark them NOT TESTED. Do not infer results from the code.
3. Simulate storage failure for criterion 11 if you can (for example by temporarily making the repository's save throw in a test build, then reverting). Otherwise NOT TESTED.
4. Responsive and keyboard checks (criteria 13 to 15) if a browser is available. Otherwise NOT TESTED. The project owner will test manually.
5. Run `npm run preview` and confirm `/`, `/setup`, `/negotiation/<any-id>` and an unknown route respond.

Automated unit tests are welcome if a test runner is already installed. Do not install one. If none exists, say so in the report.

---

## 9. Independent review (separate pass)

Re-read your own work as a skeptical reviewer. Check for: scope creep, validation gaps, unescaped user text, dead buttons, false claims in copy, hardcoded languages or units in JSX, UI depending directly on `localStorage` instead of the repository interface, duplicate types, unused files or dependencies, accessibility gaps. Fix issues and re-run affected checks.

---

## 10. Report

Write `PHASE_2_REPORT.md` containing:

- Summary and file tree of what was added or changed.
- Final session model, and any changes from the illustrative one, with reasons.
- Decisions made where this spec left a choice open.
- Results table for every acceptance criterion: PASSED, FAILED or NOT TESTED, with evidence.
- Known limitations and unfixed issues (including that `localStorage` is temporary).
- Notes for Phase 3 and Phase 6 (what the next phases should reuse or replace).
- Confirmation that no Phase 3+ features were implemented.

---

## 11. Stop

When the report is written, STOP. Do not begin Phase 3.
