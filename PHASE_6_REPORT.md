# Phase 6 report — Offline support and persistence

## Summary

Phase 6 adds an asynchronous repository backed by IndexedDB, a legacy-storage migration, localStorage and memory fallbacks, derived pending AI work with a sequential reconnection runner, a History page with two-step deletion, and a hand-written service worker/PWA flow. The frontend remains on React, TypeScript, Vite and the existing plain CSS tokens. No dependency was added and the backend was not changed.

The Phase 5 deal logic, status labels, review transitions, Retry rules and print stylesheet were preserved during the async conversion. The two deal disclaimer strings now use “It is not a legal contract or a signature.”

## Files added or changed for Phase 6

```text
Frontend/vite-project/
├── index.html
├── public/
│   ├── icons/bhashini.svg
│   └── manifest.webmanifest
├── src/
│   ├── App.tsx
│   ├── components/layout/Navbar.tsx
│   ├── features/
│   │   ├── conversation/ConversationComposer.tsx
│   │   ├── conversation/ConversationFeed.tsx
│   │   ├── conversation/SessionControls.tsx
│   │   ├── deal/TermsEditor.tsx
│   │   ├── deal/useTermTranslations.ts
│   │   └── offline/{ConnectionStatus,OfflineRuntimeProvider}.tsx
│   ├── pages/{AgreementPage,DealReviewPage,HistoryPage,NegotiationWorkspace,SetupPage}.tsx
│   ├── persistence/
│   │   ├── db.ts
│   │   ├── historySummary.ts
│   │   ├── migrateLegacyStorage.ts
│   │   ├── migration.ts
│   │   ├── offlineLogic.test.ts
│   │   ├── sessionTransform.ts
│   │   ├── syncQueue.ts
│   │   └── syncRunner.ts
│   ├── pwa/{buildId,PwaProvider}.ts[x]
│   ├── repositories/
│   │   ├── SessionRepositoryProvider.tsx
│   │   ├── createSessionRepository.ts
│   │   ├── fallbackSessionRepository.ts
│   │   ├── indexedDbSessionRepository.ts
│   │   └── sessionRepository.ts
│   └── styles/app.css
├── sw/sw.template.js
└── vite.config.ts
```

The existing app already had the Phase 5 source structure; this tree lists Phase 6 additions and touched call sites, not every source file.

## Repository interface and storage

`SessionRepository` methods now return `Promise<RepositoryResult<...>>` for create/read/list, message and session updates, deal lifecycle operations, summaries and deletion. React gets the repository from `SessionRepositoryProvider`; UI components do not import a singleton or access IndexedDB/localStorage directly.

The `bhashini` database is version 1. `sessions` has key path `id` and an `updatedAt` index. `meta` has key path `key`. Stored session shapes remain compatible with Phase 5. Reads validate and normalize records; malformed records are treated as missing and are not automatically deleted. Session mutations use a synchronous transform in one `readwrite` transaction. A write result is resolved from the transaction `complete` event. No non-IndexedDB promise is awaited inside a transaction.

The factory selects IndexedDB first, then the asynchronous localStorage repository, then memory. It reports persistence state and fallback notices. The browser persistence request is claimed once in `meta`, then `navigator.storage.persist()` runs after the claim transaction completes. Migration failure leaves IndexedDB selected and surfaces a notice rather than silently switching away from it.

## Migration behavior

The pure `planLegacyMigration()` validates and normalizes legacy records, imports the first valid record per id, counts invalid records and duplicate ids, and never overwrites an existing IndexedDB id. The runner reads the Phase 2–5 localStorage key before opening a transaction, then writes imports and a migration marker in one transaction across `sessions` and `meta`. It does not delete the legacy data; that data remains as a browser-local backup. If migration fails, the app retains the IndexedDB repository and reports that older negotiations remain in old storage.

## Service worker, manifest and install flow

The inline Vite plugin emits `dist/sw.js` from the plain JavaScript template after a production build. Its build id is a deterministic hash of the sorted asset URL list. The inspected build emitted id `ad1ac23d`, precaching:

```text
/assets/index-DNpxtc6w.js
/assets/index-z5xMOCXT.css
/favicon.svg
/icons/bhashini.svg
/index.html
/manifest.webmanifest
```

All six paths exist in `dist`; the worker has no unresolved template placeholders. Same-origin GET navigation uses network-first with a 3 second timeout and cached `index.html` fallback. Precached and `/assets/*` requests use cache-first; only successful non-partial responses are cached. `/api` and `/api/*`, non-GET requests, other origins and `/sw.js` bypass the worker. Old `bhashini-shell-*` caches are removed on activation. `skipWaiting()` is reached only from the explicit `SKIP_WAITING` message sent by the user-tapped update action; there is no automatic reload.

The manifest and `index.html` reference the existing, hand-authored `/icons/bhashini.svg`. No PNG files were generated. Some browsers may require PNG icons for installation, so installability may be limited there. The install control is shown only when the browser fires `beforeinstallprompt`.

The UI reports “Ready to use offline” only after the worker reports precache completion or confirms every precache URL is present. No browser run was available to exercise that flow.

## Pending work and reconnection

The queue is derived from saved sessions; there is no separate queue store. Missing, pending and `offline`-failed message translation/analysis and deal-term translations are eligible. Other failures remain for manual retry. Work sorts oldest first, runs sequentially with a 250 ms pause, and stops on HTTP 429 or `ai_rate_limited`. The remainder of that run is marked `ai_rate_limited` only where eligible, so it is available to manual Retry and will not be picked up automatically by the next connectivity event; completed work is not overwritten. A Web Lock is used when supported; otherwise coordination is limited to the current tab. Applying a result re-reads and updates the existing session in one transaction, checks the expected message/term still exists, and does not overwrite a completed result.

Message saving completes before analysis begins. When offline, unsent translation work displays “Waiting for internet”; it is reconsidered on app start online, the `online` event, or a successful health check after an unreachable state. Offline and AI-service-unreachable indicators are distinct. Voice remains unavailable offline with a plain-language reason.

## Verification

| Check | Result | Evidence |
|---|---|---|
| Type check | PASSED | `npx tsc -b --pretty false` exited 0 with no output. |
| Vitest pure logic | PASSED | `npm run test`: 2 files passed, 17 tests passed. |
| Lint | PASSED | `npm run lint` exited 0. Oxlint emitted React Fast Refresh and set-state-in-effect warnings; no lint errors. |
| Production build | PASSED | `npm run build` exited 0; Vite transformed 89 modules and generated `dist/sw.js`. |
| Bundle sizes | PASSED | `index.html` 0.82 kB (0.45 kB gzip); CSS 37.34 kB (7.62 kB gzip); JS 389.16 kB (116.56 kB gzip). |
| Built service worker and manifest inspection | PASSED | `dist/sw.js` has build id `ad1ac23d`, six real precache URLs, no placeholders, and the specified request/update guards. `dist/manifest.webmanifest` exists. Every precache URL resolves to a file. |
| Preview HTTP routes | NOT TESTED | `npm run preview -- --host 127.0.0.1 --port 4173` failed to bind with `listen EPERM`; no local requests to `/`, `/setup`, `/history`, `/negotiation/<id>` or an unknown route could be made. |
| Browser UI, responsive, Indic script and keyboard checks | NOT TESTED | No browser tab/app was available. Do not infer these checks from source. |
| IndexedDB, migration, fallback and persistent storage behavior | NOT TESTED | No browser runtime was available. |
| Service worker install/update, offline shell, install prompt and offline interactions | NOT TESTED | No browser runtime was available. |
| Cross-tab locking and pending work against the live API | NOT TESTED | Browser and backend were not exercised for Phase 6. |

### Vitest cases

- Migration planning: valid record import, invalid record count, duplicate id, repeated duplicate in legacy input and empty input.
- Sync eligibility/ordering: offline failure is eligible, timeout failure is not, and message and term work are ordered; term translations with pending and offline-failed states qualify, while timeout failures and completed translations do not.
- Rate-limit stop decision: `ai_rate_limited` and HTTP 429 stop; offline, timeout and HTTP 503 do not.
- History summary derivation and newest-first sorting.
- Synchronous session transform and missing-session behavior.
- Deterministic build id independent of input ordering.

IndexedDB and service worker checks were not stubbed. No “PASSED (stubbed)” results are claimed.

## Acceptance criteria

| # | Status | Evidence / limitation |
|---:|---|---|
| 1 | NOT TESTED | Requires refresh/close/reopen browser persistence verification. |
| 2 | NOT TESTED | Pure migration planning tests passed; IndexedDB migration execution was not run. Legacy key is retained by code. |
| 3 | PASSED | `runTransaction` resolves on `complete`; transaction errors/abort reject and are mapped to plain repository errors. Runtime IDB behavior not tested. |
| 4 | NOT TESTED | Sequence is assigned inside the transaction; concurrent tabs were not available to exercise it. |
| 5 | PASSED | Reads normalize records; malformed entries are omitted and delete refuses to remove unnormalizable entries. Runtime malformed DB case not tested. |
| 6 | NOT TESTED | Fallback chain and notices are implemented; browser storage failure modes were not exercised. |
| 7 | PASSED | Send, deal actions, terms save and History delete have in-flight guards or disable controls. Runtime double-click checks not tested. |
| 8 | NOT TESTED | One-time persistent-storage request is implemented; browser grant/denial was not tested. |
| 9 | NOT TESTED | Preview server could not bind (`EPERM`); offline direct loads were not tested. |
| 10 | NOT TESTED | Readiness requires worker completion/status message in code; browser event sequence was not run. |
| 11 | NOT TESTED | Offline session/deal workflow requires browser testing. |
| 12 | NOT TESTED | Offline translation text and voice availability are implemented; browser behavior was not tested. |
| 13 | PASSED | Built worker bypasses `/api*`, non-GET and other-origin requests, and `/sw.js`. Static inspection only. |
| 14 | NOT TESTED | Update banner and tap-only reload are implemented; multi-build browser update was not tested. |
| 15 | PASSED | Registration is gated by production mode, service-worker support and secure context. |
| 16 | NOT TESTED | Manifest/link/icon references were checked and exist; install prompt/browser installability was not tested. PNG icons were not produced. |
| 17 | NOT TESTED | Queue/apply logic is implemented; reconnect behavior and exactly-once network processing were not exercised. |
| 18 | PASSED | Pure tests cover offline eligibility and rate-limit stopping; code excludes other failure codes from automatic eligibility. Live API behavior not tested. |
| 19 | NOT TESTED | Requires closing and reopening the app in a browser. |
| 20 | NOT TESTED | Web Locks path is implemented; browser support and two-tab behavior were not exercised. Without Web Locks, the limitation is current-tab-only. |
| 21 | NOT TESTED | Separate online/offline and AI reachability states are implemented; connection fault cases were not exercised. |
| 22 | PASSED | Route, newest-first summary logic, exact deal status labels, destinations and empty state are implemented; Vitest covers summary/order, but rendered UI was not browser-tested. |
| 23 | PASSED | Delete requires a second inline action, repository delete uses one transaction, and failures preserve the list with an error; runtime storage failure was not tested. |
| 24 | NOT TESTED | Phase 5 paths were preserved through the async conversion; print/copy/review/confirm browser flows were not exercised. |
| 25 | PASSED | Source search found no remaining “legal instrument”; both deal-page disclaimers use “legal contract”. |
| 26 | PASSED | Type check, lint, build and Vitest exited successfully; no dependencies were added, no explicit TypeScript `any` was found, UI files do not directly access IndexedDB/localStorage/fetch, and no backend files were changed. Lint has warnings listed above. |
| 27 | PASSED | No Phase 7 feature or deployment configuration was added. |

## Phase 7 hand-off

- Production must serve `index.html` for unknown SPA paths, serve `/sw.js` with `Cache-Control: no-cache`, and serve `manifest.webmanifest` with its correct content type.
- Service workers require HTTPS or localhost. A phone opened over plain `http://<LAN address>` will not receive offline support; document this in Docker instructions.
- Production must proxy `/api` to the backend. The service worker deliberately bypasses API requests and the frontend API client uses relative `/api` URLs.

## Known limitations and decisions

- Offline shell use requires one prior online visit and a secure context (HTTPS or localhost).
- Browsers may clear locally saved data under storage pressure unless persistent storage is granted. The status line distinguishes granted storage from denied/unsupported/unknown conservatively.
- Data is unencrypted and visible to anyone using the device; History exposes saved negotiations. Other open tabs need a refresh to see updates.
- Legacy localStorage is retained as a backup for this phase.
- SVG is the only app icon. PNG sizes were not generated; installation may be limited in browsers that require PNG icons.
- IndexedDB, service worker, installation, offline behavior and browser checks were not run in this sandbox. Preview route checks were blocked by the sandbox's `EPERM` bind restriction.
- If Web Locks is unavailable, pending work can be coordinated only within the current tab; no additional cross-tab lock mechanism was added.
- No Phase 7 work was started.
