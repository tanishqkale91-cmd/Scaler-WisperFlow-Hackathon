# Phase 7 report — Docker, testing and final delivery

## Summary

Added delivery configuration and handover documentation without adding an application dependency or changing the backend API. The production frontend build succeeds and emits the hand-written service worker. Compose YAML parses, but Docker cannot connect to its daemon socket in this environment, so images, nginx behavior, the stack, and the HTTP smoke checks were not run. The backend suite was attempted and could not import FastAPI or Pydantic; it is reported as NOT TESTED.

## Files added or changed

- `Backend/requirements.txt`: pinned the four packages to the versions specified in the phase prompt.
- `Backend/Dockerfile`, `Backend/.dockerignore`: minimal Python 3.13 image, requirements-first install, app-only copy, non-root runtime, and ignored local secrets/test artifacts.
- `Backend/.env.example`: clarified the no-key demo and force-demo settings.
- `Backend/README.md`: documented the distinct local `Backend/.env` and Compose root `.env` locations for Sarvam configuration.
- `Frontend/vite-project/Dockerfile`, `.dockerignore`, `nginx.conf`: Node 22 build stage, nginx static server and same-path API proxy.
- `docker-compose.yml`: web and internal API services, health check, named default network, optional interpolation defaults, and only the web host port.
- `.env.example`, `.gitignore`: safe placeholders and required ignores.
- `scripts/smoke_test.sh`, `scripts/count_lines.sh`: executable HTTP acceptance and source line-count scripts.
- `README.md`, `docs/DEMO_SCRIPT.md`: setup, limitations, architecture and presentation handover.
- `Frontend/vite-project/src/components/layout/SiteLayout.tsx`: route-specific document titles.
- `Frontend/vite-project/src/pwa/PwaProvider.tsx`: initialize service-worker support state from browser support and secure-context conditions.
- `Frontend/vite-project/src/pages/HistoryPage.tsx`: removed redundant initial loading/error state updates.

No package installation or frontend dependency change was made. The lockfile existed. No app feature, API route, or AI/voice behavior was added or changed.

## Delivery decisions

- **Backend image:** `python:3.13-slim`; the pinned requirements are copied before `Backend/app/` for layer caching. Tests, local virtual environments, `.env*`, bytecode and Git metadata are excluded. The runtime uses a non-root UID 10001 and runs exactly `uvicorn app.main:app --host 0.0.0.0 --port 8000` without reload. Port 8000 is not published to the host.
- **Frontend image:** multi-stage `node:22-alpine` build then `nginx:alpine`. The existing lockfile is copied before `npm ci`. The Docker build does not set `VITE_API_BASE_URL`; source defaults the API client to relative `/api`. Frontend `.env*`, `node_modules`, `dist`, Git metadata and logs are excluded from the build context.
- **nginx:** gzip is enabled for text, JS, CSS, JSON, SVG and manifest types. Unknown routes fall back to `index.html`; `/assets/` missing files return 404. `index.html` and `/sw.js` are no-cache, immutable assets are one-year cached, manifest has `application/manifest+json`, and icons have short caching. `/api` and `/api/` keep their request path, proxy to `api:8000`, use forwarded headers and a 30-second read timeout, and return `Cache-Control: no-store`. The body limit is 16 KiB to match `Backend/app/main.py`'s 16,384-byte body guard. Basic hardening headers are present and nginx version tokens are off. No CSP header was added because no browser verification was available.
- **Compose:** no obsolete `version` key or `env_file`; defaults allow startup without a root `.env`. The `api` service health check uses Python's standard library. The named default network is `bhashini-network`; `web` waits for API health and is the only service with a published port (`${WEB_PORT:-8080}:80`).
- **Environment:** root `.env.example` contains placeholders only. `SARVAM_API_KEY` remains empty for demo; `AI_PROVIDER=demo` forces demo even if a key is present. Compose passes backend defaults matching `Backend/.env.example`.

## Code facts verified by reading

- `Frontend/vite-project/package-lock.json` exists.
- No `pydantic_settings` or `BaseSettings` import exists; plain `pydantic` is sufficient.
- `Frontend/vite-project/src/services/aiClient.ts` defaults to `/api`; Vite's proxy is only for dev/preview. The production Docker build leaves `VITE_API_BASE_URL` unset.
- The service worker returns without interception for non-GET requests, other origins, `/sw.js`, `/api`, and `/api/*`.
- Backend provider selection is in `Backend/app/config.py`; no key selects demo mode.
- `Backend/app/main.py` limits analysis/translation request bodies to 16,384 bytes.
- `AGENTS.md` has the exact uppercase filename and describes React, TypeScript, Vite, plain CSS and FastAPI; it does not claim Tailwind.
- The root has no `LICENSE`; the owner should choose a license if one is wanted.

## Verification results

### Frontend and scripts

From `Frontend/vite-project`:

```text
$ npx tsc -b --pretty false
exit 0; no output

$ npm run lint
exit 0; 9 warnings, 0 errors

$ npm run test
Test Files  2 passed (2)
     Tests  17 passed (17)

$ npm run build
vite v8.4.0 building client environment for production...
✓ 89 modules transformed.
dist/index.html                   0.82 kB │ gzip:   0.45 kB
dist/assets/index-z5xMOCXT.css   37.34 kB │ gzip:   7.62 kB
dist/assets/index-0HDjgvxI.js   389.55 kB │ gzip: 116.72 kB
✓ built in 839ms
```

Actual emitted file sizes were `index.html` 821 bytes, CSS 37,346 bytes, JavaScript 389,556 bytes, `sw.js` 3,136 bytes, manifest 408 bytes, SVG icon 312 bytes, and favicon 324 bytes.

`bash -n scripts/smoke_test.sh scripts/count_lines.sh` exited 0. `./scripts/count_lines.sh` reported:

```text
TypeScript/JavaScript    4244
CSS                      1348
Python                    999
Shell                     116
Docker/nginx/Compose      149
Total                    6856
```

The counter excludes `.git`, dependencies, `dist`, virtual environments, bytecode caches, and `prompts/`; it counts nonblank, non-comment-only lines.

`docker compose config --quiet` exited 0. This validates Compose parsing only; it does not start or build the services.

### Backend tests

Attempted from `Backend/`:

```text
$ PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -v
Ran 5 tests in 0.001s
FAILED (errors=5)
```

All five test modules failed during import because the environment has no backend virtualenv and its system Python 3.14 lacks packages: `ModuleNotFoundError: No module named 'fastapi'` and `ModuleNotFoundError: No module named 'pydantic'`. No package installation was attempted. Backend tests are **NOT TESTED**; this is not a passing result.

### Docker, nginx, browser and smoke checks

The Docker CLI and Compose client are present, but `docker info --format '{{.ServerVersion}}'` failed with `permission denied while trying to connect to the Docker API at unix:///var/run/docker.sock`. Therefore Dockerfiles, nginx syntax/runtime, containers, `docker compose up --build`, and `scripts/smoke_test.sh` against a live stack are **NOT TESTED**. No browser-dependent check was run.

### Built service worker inspection

After the production build, `Frontend/vite-project/dist/sw.js` contained build id `75ae84a5` and these six precache URLs:

```text
/assets/index-0HDjgvxI.js
/assets/index-z5xMOCXT.css
/favicon.svg
/icons/bhashini.svg
/index.html
/manifest.webmanifest
```

The file has no unresolved template placeholders. Static inspection confirms its guards bypass non-GET, cross-origin, `/sw.js`, `/api`, and `/api/*` requests; this is source/artifact inspection, not browser behavior verification.

## Lint warning review

Lint exits 0 with nine warnings:

- **Four `react/only-export-components` warnings:** `PwaProvider.tsx`, `SessionRepositoryProvider.tsx` (two exported hooks), and `OfflineRuntimeProvider.tsx` export a hook alongside a provider component. This affects Fast Refresh behavior while editing those modules in development, not production app behavior. Splitting modules would be a structural change outside delivery scope.
- **Five `react/set-state-in-effect` warnings:** `OfflineRuntimeProvider.tsx` starts asynchronous health/persistence reads from its effect; state changes follow those external async results. `HistoryPage.tsx` loads repository data asynchronously. `AgreementPage.tsx`, `DealReviewPage.tsx`, and `NegotiationWorkspace.tsx` set loading/error state when the route/session changes, then read persisted data asynchronously. The loading state prevents stale route data being presented while that read is pending. No loop or synchronous data mutation was found. History's redundant initial loading/error writes were removed; the remaining warning is the lint rule's warning on invoking the async loader from the effect.

The PWA support state now initializes from the secure-context/service-worker check instead of immediately setting state after mount, removing one redundant render and one lint warning. The remaining warnings were not mass-disabled.

## Secret, ignore and stale-copy review

- Searched text files throughout the repository (including hidden files) for long `sk-`/`sk_` values, Google-style keys, bearer tokens, private-key headers, and long hardcoded key/secret/token assignments. No credential-like value was found. A broader key-assignment search matched only the documented placeholder `SARVAM_API_KEY=...` in `Backend/README.md`; it was reviewed and contains no key.
- `git ls-files -ci --exclude-standard` returned no tracked ignored paths. Current untracked files include intended phase prompts, reference images, source files and reports; they were left in place. `node_modules`, `dist`, `.venv`, `.env`, bytecode and editor/log paths are ignored. `Backend/.env.example` and root `.env.example` remain allowed.
- The repository has no built image, so image layers could not be scanned. The Dockerfiles copy app source but no `.env`, and pass provider settings only at runtime through Compose.
- Search found no stale Tailwind claim, “coming in the next phase” copy, localStorage-only claim, or “legal instrument” copy in the current README, user-facing source or deployment docs. Phase labels remain only in internal CSS comments and a test description. Earlier phase reports and prompt files were not rewritten.
- `AGENTS.md` already states the real plain-CSS stack; no edit was needed.

## Accessibility source review

Source inspection found `<html lang="en">`, a skip link to a focusable `main`, and explicitly labelled setup/composer controls. Route-specific `document.title` values were added for home, setup, history, negotiation, deal review, agreement and unknown routes. These are source checks only: keyboard focus order, focus visibility, screen-reader behavior, and the title changes in a running browser are **NOT TESTED**.

## Acceptance test status

| No. | Acceptance test | Result | Evidence / next step |
|---:|---|---|---|
| 1 | `docker compose up --build` succeeds | NOT TESTED | Docker daemon socket permission denied. Owner runs the command in the checklist. |
| 2 | Exposed port shows the real application UI | NOT TESTED | No running web container. Owner checks the root element and smoke test. |
| 3 | Starts with no `.env` or keys in demo mode | NOT TESTED | Compose defaults and backend config were read; runtime startup was not available. |
| 4 | Demo mode completes a negotiation to confirmed agreement | NOT TESTED | Requires browser walkthrough. |
| 5 | Offline text negotiation works after production caching | NOT TESTED | Requires browser/service-worker/network testing. |
| 6 | Session survives refresh | NOT TESTED | Requires browser persistence test. |
| 7 | Negotiation terms are tracked | NOT TESTED | Requires browser conversation flow. |
| 8 | Deal summary is generated | NOT TESTED | Requires browser deal-review flow. |
| 9 | Both confirmations work; edits clear them | NOT TESTED | Requires browser bilateral review flow. |
| 10 | Responsive at 360/390/768/1280px, light theme, Indic rendering and keyboard focus | NOT TESTED | No browser run; owner should test all four widths, scripts and keyboard navigation. |
| 11 | API/network errors are handled gracefully | NOT TESTED | Requires browser/API fault injection. |
| 12 | At least 300 meaningful original code lines | PASSED | `scripts/count_lines.sh`: 6,856 lines. |
| 13 | Smoke test passes against running stack | NOT TESTED | Script syntax checked, but stack unavailable. |
| 14 | No secrets in repository or images | NOT TESTED | Repository search found no credential-like value; image scan impossible because no image was built. Owner should also inspect `git status --short`. |

## Owner manual checklist

Run from the repository root. These checks are still required; no test below is implied to have passed in this environment.

1. **Build and start without `.env` or keys:**

   ```sh
   env -u SARVAM_API_KEY -u AI_PROVIDER docker compose --env-file /dev/null up --build -d
   docker compose ps
   ```

   Expected: the build completes; `api` becomes healthy, `web` is running, only web publishes host port 8080, and the API is not host-published. Then run `curl -fsS http://localhost:8080/api/health`; expected JSON has `"status":"ok"` and `"mode":"demo"`.

2. **Check served app and delivery routes:**

   ```sh
   curl -fsS http://localhost:8080/ | grep -q 'id="root"'
   curl -fsS http://localhost:8080/negotiation/abc/review | grep -q 'id="root"'
   curl -i http://localhost:8080/assets/does-not-exist.js
   curl -I http://localhost:8080/sw.js
   curl -I http://localhost:8080/manifest.webmanifest
   ```

   Expected: first two commands exit 0; the missing asset is HTTP 404 (not HTML); `sw.js` is JavaScript with `Cache-Control: no-cache`; manifest is HTTP 200 with `application/manifest+json`.

3. **Run the HTTP acceptance script:**

   ```sh
   ./scripts/smoke_test.sh
   ```

   Expected: nine `PASS` lines, `Detected AI mode: demo`, and `All smoke checks passed.` If using a different host port, run `WEB_PORT=8090 ./scripts/smoke_test.sh` with the matching published port.

4. **Exercise the app:** follow [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) to complete a buyer/seller negotiation. Confirm both parties, edit terms and verify both confirmations clear, review the record, and try print/copy. Expected: the deal is “Confirmed by Both” only after both explicitly confirm the current terms; the record remains labelled as not a contract or signature.

5. **Offline and persistence:** first visit the production app online, create a session, and confirm the UI reports offline readiness only after precaching. Refresh to check persistence; then use browser developer tools to go offline, type a message, reconnect and verify eligible work retries. Expected: the message remains saved and shows “Waiting for internet” while disconnected; translation is not claimed complete offline.

6. **Manual presentation/accessibility checks:** at viewport widths 360, 390, 768 and 1280 px, check layout and light theme; inspect Hindi and Marathi text; navigate controls with keyboard only and verify visible focus and route titles. Expected: no clipped/overlapping controls, readable script glyphs, usable focus order, and relevant document title on each route. These checks need a browser and remain NOT TESTED here.

7. **Error handling and final repository review:** stop the API with `docker compose stop api`, observe the app's service error state, then restart with `docker compose start api`. Run `git status --short` and `git ls-files -ci --exclude-standard`. Expected: error is communicated without claiming a translation completed; no `.env`, key, ignored generated file or secret should be committed. After the demo, stop containers with `docker compose down`.

## Known limitations

- Dockerfile and nginx runtime behavior, the Compose stack and smoke checks still require owner execution because the Docker daemon socket is inaccessible here.
- Browser responsive, route, focus, Indic rendering, voice, offline and persistence checks remain manual. No browser behavior is claimed as tested.
- Backend unit tests need the project's Python dependencies available in `Backend/.venv`; this environment lacks FastAPI and Pydantic and no installation was run.
- Real Sarvam behavior and the opt-in `Backend/scripts/check_sarvam.py` have not been tested; there is no authorized key or network test in this run.
- Data is stored unencrypted on a shared device; identity is not verified and there is no cross-device sync. The app has only SVG icons; PNG icons were not produced.
- Demo phrases and AI-written Indic interface labels need native-speaker review before presentation.
- No `LICENSE` exists; the owner should choose a license if one is required.

## Final delivery note

Phase 7 only. No Docker stack acceptance was claimed and no Phase 8 work was started.
