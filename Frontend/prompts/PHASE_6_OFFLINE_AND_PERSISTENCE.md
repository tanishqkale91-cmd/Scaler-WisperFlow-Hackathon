# PHASE 6: OFFLINE SUPPORT AND PERSISTENCE

Project: BHASHINI Negotiation Engine
Prerequisite: Phase 5 (Deal Summary and Confirmation) is implemented.

This is the authoritative specification for Phase 6. Implement Phase 6 ONLY. Follow `AGENTS.md` for the permanent rules.

Phase 6 makes the app genuinely usable in low-connectivity places: sessions move from `localStorage` to IndexedDB, a hand-written service worker caches the app shell, the app can be installed, and anything waiting for the internet (translations) is kept safely and sent automatically when the connection returns. **Nothing a user typed, confirmed or saved may ever be lost, duplicated or silently discarded.**

---

## 1. Environment rules

- The sandbox has no network and probably no browser. Do NOT run `npm install` or `pip install`. **Add no dependencies**: no `vite-plugin-pwa`, no `workbox`, no `idb`, no `fake-indexeddb`. Everything is hand-written with browser APIs.
- Do NOT change the backend. Phase 6 is frontend only.
- Plain CSS with existing tokens. TypeScript strict, no `any`.
- Frontend unit tests with Vitest (already installed) cover only **pure logic** (section 9). IndexedDB and service worker behaviour cannot be run in the sandbox. Mark those checks NOT TESTED. Do not claim they work.
- Vite `base` stays `/` and `BrowserRouter` stays.

---

## 2. Carry-over fixes (do first)

1. **Disclaimer wording.** Replace "It is not a legal instrument or a signature" with "It is not a legal contract or a signature" everywhere it appears. Plain words matter for these users.
2. Confirm the Phase 5 status labels, retry behaviour and print styles are unchanged by this phase's refactor.

---

## 3. Scope

### 3.1 Async repository (breaking refactor, do it carefully)

IndexedDB is asynchronous. Convert `SessionRepository` so every method returns a `Promise` of the existing typed success or failure result. Update every call site (pages, hooks, components). Rules:

- UI components receive the repository through a React context or provider (for example `useSessionRepository()`), created once at startup. Components never import a global singleton and never touch `indexedDB` or `localStorage` directly.
- Pages show an accessible loading state (`role="status"`, "Loading...") while the repository resolves, and a friendly error state if it fails. No blank screens.
- **All mutations are read-modify-write inside a single IndexedDB `readwrite` transaction.** Implement one generic helper, for example `updateSession(id, transform)`, where `transform` is a **synchronous pure function** (the Phase 3 to 5 transition logic). Do not `await` anything that is not an IndexedDB request inside the transaction, or it will auto-commit early. This keeps two browser tabs from overwriting each other's messages.
- Resolve a write as successful only on the transaction's `complete` event, never on the request's `success` event. A write is durable only when the transaction completes. Map `abort` and errors, including `QuotaExceededError`, to the existing typed failure results with plain messages ("Could not save on this device. Storage may be full.").
- Message `sequence` numbers are assigned inside the transaction. Double-tap and double-click protection from earlier phases must still hold across the longer async gap.
- All existing repository operations keep their meaning: create session, get, list, append message, update session state, update message AI fields, and all Phase 5 deal operations (finish and create deal, update terms, record confirmation, request changes, reject, update translations).
- Add `deleteSession(id)` (section 3.7) and `listSessionSummaries()` (lightweight list data for History).

### 3.2 IndexedDB implementation

- Database `bhashini`, version 1. Object stores:
  - `sessions`: `keyPath: "id"`, index on `updatedAt`.
  - `meta`: `keyPath: "key"` (migration record and similar flags).
- Handle `onupgradeneeded` (create stores), `onversionchange` (close the connection so another tab can upgrade) and `onblocked` (show a plain message, do not hang).
- Validate every record read from the database with the existing session validator and normalizer. A malformed record is treated as missing for that session, never a crash, and never deleted automatically.
- Keep the stored shape the same as Phase 5 (sessions with optional messages and deal). Do not redesign the data model.
- After the first successful save, call `navigator.storage.persist()` if available. Record the result (granted, denied, unsupported). Surface it honestly (section 3.6). Do not request it repeatedly.

### 3.3 Fallback when IndexedDB is unavailable

If IndexedDB cannot be opened (some private-browsing modes, blocked storage), fall back to the existing `localStorage` implementation, converted to the async interface, and show a persistent notice: "Your browser is limiting storage. Your negotiations may not be kept after you close this page." If neither works, use in-memory storage with the same notice, stronger: "Nothing will be saved." The app stays usable. Never pretend data is saved when it is not.

### 3.4 One-time migration from localStorage

- On first successful IndexedDB open, read the legacy `localStorage` sessions, validate and normalize each with the existing validator, and write them to IndexedDB in **one transaction**.
- Skip (do not abort on) invalid records and count them. Never overwrite a session that already exists in IndexedDB with the same id.
- Record the migration in the `meta` store (date, imported count, skipped count) so it never runs twice.
- **Do not delete the legacy localStorage data.** Keep it as a backup this phase and say so in the report. If any records were skipped, show a small notice once: "N older negotiations could not be restored. They are still stored in this browser's old storage."
- The migration pure logic (plan: which records import, which skip) must be a separate, unit-tested function.

### 3.5 Service worker and PWA (hand-written)

**Build integration (no dependency):** add a small inline Vite plugin in `vite.config.ts` that, at the end of the production build, writes `dist/sw.js` from a template file in the project (for example `sw/sw.template.js`), replacing placeholders with the list of built asset URLs (the hashed JS and CSS files, `index.html`, manifest, icons) and a **deterministic build id** (a hash of that list, not a timestamp). Keep the template plain JavaScript.

**Registration:** a module such as `src/pwa/registerServiceWorker.ts`. Register only when `import.meta.env.PROD` is true, the browser supports service workers and `window.isSecureContext` is true (HTTPS or localhost). In development, register nothing, so developers never fight a stale cache. If unsupported or insecure, the app works normally and the status shows "Offline use is not available on this connection."

**Service worker behaviour:**

- `install`: precache the shell list into a cache named with the build id. Do not call `skipWaiting()` automatically.
- `activate`: delete caches from older builds, then `clients.claim()`.
- `fetch`, same-origin `GET` requests only:
  - **Never touch** `/api/*`, non-GET requests, other origins, or the service worker file itself. Translation calls must always go to the network and fail normally when offline.
  - Navigation requests: **network first with a short timeout (about 3 seconds)**, falling back to the cached `index.html` (SPA fallback), so deep links such as `/negotiation/<id>/review` work offline and slow networks do not hang.
  - Precached assets and `/assets/*`: cache first.
  - Cache only successful (`response.ok`) responses. Never cache errors or partial responses.
- Message channel: the worker accepts a `SKIP_WAITING` message. It tells clients when precaching has finished so the UI can truthfully say "ready offline".

**Update flow:** when a new worker is waiting, show a calm banner: "A new version is ready. Reload when you finish the current negotiation." with a "Reload now" button. Reload only on that tap (send `SKIP_WAITING`, reload on `controllerchange`). **Never reload automatically**: it could interrupt a negotiation.

**Manifest and icons:** `public/manifest.webmanifest` (name, short name, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, light `theme_color` and `background_color` matching the design tokens, description in plain English) and a `<link rel="manifest">`, `theme-color` meta tag and apple touch icon reference in `index.html`. Icons: hand-author an SVG app icon in the project's style. Add PNG sizes (192 and 512, plus a maskable variant) only if you can generate real PNG files in the sandbox. If you cannot, say so in the report: installability on some browsers may require PNG icons, and this is a known limitation. Do not reference icon files that do not exist.

**Install button:** capture `beforeinstallprompt`. Show an "Install app" button only while that event is available, hide it after install. No install instructions for browsers without the event, and no button that does nothing.

### 3.6 Offline and connection status UI

Truthful, calm, never alarming. A small status area (navbar or workspace session bar) and, in the workspace, clear text:

- **Connection:** "Online" or "Offline. You can keep typing and confirming deals. Translation and voice need internet." Use `navigator.onLine` plus the `online` and `offline` events. `navigator.onLine` can be wrong (connected to Wi-Fi with no internet), so a failed AI request or failed health check also shows the existing "AI service not reachable" state. Keep **offline** and **unreachable** as two distinct states.
- **Offline readiness:** "Ready to use offline" appears **only** after the service worker reports precaching complete. Otherwise "Not yet available offline. Open the app once with internet." or the unsupported or insecure message. Never claim readiness that has not happened.
- **Storage:** show whether storage is protected: "Saved on this device" when persist was granted, or "Saved on this device. The browser may clear it if storage runs low." when denied or unsupported. In fallback modes show the stronger notices from section 3.3.
- **Waiting items:** a line such as "3 messages are waiting for internet" while offline, and "Sending 2 of 3..." during sync.
- Update banner and install button as above.
- Voice already disables itself offline (Phase 3). Verify it still does.

### 3.7 History page (`/history`)

The handoff lists this as optional. It is included because users otherwise have no way back to a saved negotiation.

- Route `/history` and a navbar or footer link "History".
- List sessions newest first by `updatedAt`. Each row shows: product and quantity, buyer and seller names or roles, the two languages, last updated time, message count, and a status (conversation active, paused or ended, plus deal status using the exact Phase 5 labels when a deal exists).
- Each row links to the right place: the workspace, or the review page, or the agreement page, depending on state.
- Empty state: "No saved negotiations yet" with a link to start one.
- **Delete** per session with a two-step inline confirmation (privacy on a shared phone): "Delete this negotiation from this device? This also deletes its agreement record. Print or copy it first if you need it." No bulk delete. No auto-delete. Deletion failures show an error and change nothing.
- Loading, error and malformed-record states are friendly.
- Mobile-first, accessible, same design system.

### 3.8 Pending work and reconnection (no silent loss, no duplicates)

Messages and deal terms are already saved locally before any AI call (Phases 3 to 5). What can be "pending" is AI work: translations and analysis of messages, and translations of deal terms.

- **Derive the queue from stored data**, do not create a separate store that can drift. A message is eligible for automatic sending when its translation is missing, stuck `pending`, or failed with the error code `offline`. Deal term translations follow the same rule.
- **Automatic retry only for `offline` and stuck-pending items.** Items that failed with other errors (rate limit, timeout, auth, bad response, `demo_phrase_unknown`) are NOT retried automatically: they keep their manual Retry button, so a failing service is not hammered.
- Trigger processing on the `online` event, on app start when online, and when a successful health check follows an unreachable state.
- Process **sequentially, oldest first**, one request at a time, with a short pause between requests. Stop the whole run on HTTP 429 or `ai_rate_limited` and leave the rest for manual Retry. Show progress ("Sending 2 of 3...").
- **Idempotent and safe:** apply a result only if the message still exists and does not already have a `done` translation, inside one transaction. Never create a message from a sync result. Never overwrite a `done` result with another one.
- **Single worker across tabs:** use the Web Locks API (`navigator.locks.request`, with `ifAvailable`) so two tabs do not process the same items. If Web Locks is unavailable, process in the current tab only and note the limitation.
- A message that was sent while offline must display clearly as "Waiting for internet", then update in place when translated. It must never appear twice.
- If the app is closed with items pending, they are found and processed the next time it opens online.

---

## 4. Out of scope (do not build)

Docker or nginx files (Phase 7), backend changes, cross-device sync, accounts, push notifications, the Background Sync API, Workbox or any PWA library, encryption of stored data, import or export of data, bulk delete, offline AI or offline speech recognition, any Phase 7 feature.

Do not create empty folders or placeholder files for later phases.

---

## 5. Design requirements

Light theme, existing tokens, mobile-first, 44px targets, visible focus, WCAG AA. Status messages use `role="status"` (and `role="alert"` only for real failures). Offline and update notices are calm and dismissible where sensible, never blocking the work. Banners must not cover the sticky navbar, the composer or the review buttons. Plain, short language. No claims that anything works offline that does not.

---

## 6. Architecture rules

- Modules: `db` (open, upgrade, transaction helpers), `indexedDbSessionRepository`, `localStorageSessionRepository` (fallback), `memorySessionRepository` (last resort), `migration` (pure plan plus runner), `sync` (pure eligibility and ordering plus runner), `pwa` (registration, status, install), `ConnectionStatus`, `History` components.
- Pure logic is separate from browser APIs so it can be unit tested.
- The repository factory chooses IndexedDB, then localStorage, then memory, and reports which one is active.
- The service worker template is its own file, plain JavaScript, with no imports.
- Keep Phase 5 pure deal logic untouched except where the async refactor requires it.

---

## 7. Hand-off notes for Phase 7 (state in the report)

- The production server must serve `index.html` for unknown paths (SPA fallback), serve `/sw.js` with `Cache-Control: no-cache`, and use correct `Content-Type` for `manifest.webmanifest`.
- Service workers need HTTPS or `localhost`. A demo opened by phone over plain `http://<LAN address>` will not get offline support. Docker docs must say this.
- The Vite dev proxy for `/api` does not exist in production. Phase 7 must proxy `/api` to the backend (for example through nginx) so the SW's "never touch /api" rule and the client's relative `/api` base keep working.

---

## 8. Acceptance criteria

**Storage and migration**
1. Sessions, messages, deals, confirmations and history live in IndexedDB. After a refresh and after closing and reopening the browser, everything is still there.
2. Existing `localStorage` sessions from Phases 2 to 5 appear in IndexedDB after the first run, once. Invalid records are skipped and counted. Legacy data is not deleted.
3. Every write resolves only after its transaction completes. A failed or aborted write shows a plain error and changes nothing.
4. Two tabs sending messages to the same session never overwrite each other. Sequence numbers stay unique.
5. A malformed record never crashes a page or gets deleted.
6. If IndexedDB is unavailable, the app falls back to `localStorage`, then memory, with the correct persistent notice each time.
7. Double-clicking Send, Confirm or Save still creates one change.
8. `navigator.storage.persist()` is requested once after the first save and the storage line reflects the result honestly.

**Offline and PWA**
9. After one online visit, the production build loads with the network off, including a direct load of `/`, `/setup`, `/history` and `/negotiation/<id>`.
10. "Ready to use offline" appears only after precaching is complete.
11. Offline, the user can create a session, type and send messages, switch speakers, pause, resume, finish the conversation, edit deal terms, confirm as both parties, and view history. All of it persists.
12. Offline, translation shows "Waiting for internet", voice is disabled with its reason, and nothing crashes.
13. The service worker never intercepts `/api/*`, non-GET requests or other origins.
14. A new build shows the update banner. The app reloads only after the user taps "Reload now". Old caches are removed.
15. No service worker is registered in development.
16. The manifest is valid and linked. No referenced icon file is missing. The Install button appears only when the browser offers installation.

**Reconnection**
17. Messages sent offline are translated automatically after reconnecting, oldest first, one at a time, exactly once each, with no duplicates and no change to original text.
18. Only `offline` and stuck-pending items auto-retry. Other failures keep manual Retry. A 429 stops the run.
19. Closing the app with pending items and reopening it online processes them.
20. With two tabs open, each pending item is processed once (Web Locks) or the limitation is documented.
21. Offline and "AI service not reachable" are shown as distinct states, and `navigator.onLine` being wrong does not mislead (a failed request still shows the unreachable state).

**History**
22. `/history` lists sessions newest first with correct statuses (exact Phase 5 labels), links to the correct page, and shows an empty state.
23. Delete requires two steps, removes the session and its deal, and shows an error without changes on failure.

**General**
24. The Phase 5 flows (finish, review, confirm, reject, print, copy) still work after the async refactor.
25. Disclaimer wording is "legal contract" everywhere.
26. Type check, lint, build and Vitest pass. No new dependencies. No `any`. No UI component touches `indexedDB`, `localStorage` or `fetch` directly. Backend untouched.
27. No Phase 7 feature exists.

---

## 9. Verification (run each, do not assume)

1. Type check, lint, `npm run build` with real output and bundle sizes. Confirm `dist/sw.js` and `dist/manifest.webmanifest` exist, that `sw.js` contains a real asset list and no unreplaced placeholders (inspect the built file and report what you saw).
2. Vitest unit tests for pure logic, with real output: migration plan (valid, invalid, duplicate-id, empty), sync eligibility (which messages and terms qualify, error-code rules, ordering oldest first, 429 stop), session summary derivation for History (statuses and ordering), the generic transform helper's pure part, and build-id determinism if testable.
3. IndexedDB, service worker, install, offline behaviour and browser checks: NOT TESTED unless a browser is actually available. Do not infer from code. Stubbed tests must use a temporary build, be fully reverted, and be labelled "PASSED (stubbed)".
4. Do not fabricate results. Anything not run is NOT TESTED.

---

## 10. Independent review (separate pass)

Check as a skeptic: any write that resolves before transaction complete, any `await` of a non-IndexedDB promise inside a transaction, any path that can overwrite data from another tab, a migration that can run twice or delete legacy data, a sync path that can duplicate or overwrite a message, automatic retries of non-offline errors, the service worker touching `/api/*`, caching of non-OK responses, an automatic reload, "ready offline" shown before it is true, UI touching browser storage APIs directly, a loading state that can hang forever, unreferenced or missing icon files, deletion without confirmation, hardcoded strings that belong in config, dead buttons. Fix issues and re-run affected checks.

---

## 11. Report

Write `PHASE_6_REPORT.md`: summary and file tree; the final repository interface; IndexedDB schema; migration behaviour; service worker strategy per request type; sync rules; decisions where the spec left a choice; a results table for every acceptance criterion (PASSED, PASSED (stubbed), FAILED, NOT TESTED, with evidence); the Vitest case list and real results; the Phase 7 hand-off notes from section 7; known limitations.

State these limitations honestly: offline use requires one prior online visit and HTTPS or localhost; browsers may clear storage under pressure unless persistence is granted; data is unencrypted and visible to anyone using the device (History shows past negotiations); other open tabs need a refresh to show changes; legacy `localStorage` data is kept as a backup; PNG icons or installability if not produced; IndexedDB and service worker behaviour were not run in the sandbox.

## 12. Stop

When the report is written, STOP. Do not begin Phase 7.
