# PHASE 7: DOCKER, TESTING AND FINAL DELIVERY

Project: BHASHINI Negotiation Engine
Prerequisite: Phase 6 (Offline Support and Persistence) is implemented.

This is the authoritative specification for Phase 7. Implement Phase 7 ONLY. Follow `AGENTS.md` for the permanent rules.

Phase 7 makes the project **runnable by anyone with one command**, and delivery-ready for the hackathon: `docker compose up --build` starts the real app with no keys, the README is honest and complete, the repository is clean, and the acceptance tests have real results. **No new product features.** Do not change app behaviour except to fix bugs found while preparing delivery, and list every such fix in the report.

---

## 1. Environment rules (read first)

- The sandbox has no network, and almost certainly **no Docker**. Do NOT run `npm install` or `pip install`. Do not add application dependencies.
- You can write every Docker and nginx file, but you probably **cannot run them**. Do not claim they work. Mark the Docker acceptance tests NOT TESTED unless you really ran them. The project owner will run them, using the smoke test script in section 4.5.
- Do not change the backend API or the frontend's behaviour. Fixes only, with a note in the report.
- Do not rewrite or reorganize the existing `prompts/` folder or phase reports.
- Never write real keys anywhere. Never commit `.env`.

---

## 2. Target layout

```
/ (repo root)
  docker-compose.yml
  .env.example
  .gitignore
  .dockerignore                (or per-service ones, see 3.1)
  README.md
  AGENTS.md                    (exact upper-case name)
  LICENSE                      (only if the owner asks; otherwise do not invent one)
  Backend/
    Dockerfile
    .dockerignore
    requirements.txt           (pinned, see 3.2)
    ...existing...
  Frontend/vite-project/
    Dockerfile
    .dockerignore
    nginx.conf
    ...existing...
  scripts/
    smoke_test.sh              (runs against a running stack, see 4.5)
    count_lines.sh             (see 6.2)
  docs/
    DEMO_SCRIPT.md
```

---

## 3. Docker

### 3.1 Services

Two services:

1. **`web`**: builds the frontend, serves it with nginx, and proxies `/api/` to the backend. This is the only service published to the host.
2. **`api`**: the FastAPI backend with uvicorn. **Not published to the host by default.** It is reachable only on the compose network as `api:8000`.

Compose file rules:

- No `version:` key (obsolete). Use a named default network.
- `web` publishes `${WEB_PORT:-8080}:80`.
- `web` `depends_on` `api` with `condition: service_healthy`.
- `api` has a healthcheck against `/api/health` using Python's standard library or `wget`/`curl` that exists in the image. Do not assume `curl` is installed in `python:slim`. Use `python -c "import urllib.request; ..."`.
- `restart: unless-stopped` on both is acceptable.
- **No `.env` file may be required.** Pass configuration with `environment:` entries that use defaults, for example `SARVAM_API_KEY: ${SARVAM_API_KEY:-}`. Compose reads a root `.env` automatically for substitution when present, and works without it. Do NOT use an `env_file:` entry that fails when the file is missing.
- Environment passed to `api`: `SARVAM_API_KEY`, `AI_PROVIDER`, `SARVAM_BASE_URL`, `SARVAM_TRANSLATE_MODEL`, `SARVAM_TRANSLATE_MODE`, `SARVAM_CHAT_MODEL`, `REQUEST_TIMEOUT_SECONDS`, `ALLOWED_ORIGINS` (default to the values documented in `Backend/.env.example`). With no key, the backend must start in demo mode.
- Never bake a key into an image. Never print it. Do not log it.

### 3.2 Backend image

- Base `python:3.13-slim` (the owner tested on Python 3.13).
- **Pin `Backend/requirements.txt`** to the versions the owner tested: `fastapi==0.162.0`, `uvicorn==0.54.0`, `httpx==0.28.1`, `pydantic==2.12.4`. If any code imports `pydantic_settings`, either remove that import or add it pinned (`pydantic-settings==2.12.0`) and tell the owner. Plain `uvicorn`, not `uvicorn[standard]`.
- Copy `requirements.txt` first for layer caching, `pip install --no-cache-dir -r requirements.txt`, then copy the app.
- Run as a non-root user. Set `PYTHONDONTWRITEBYTECODE=1` and `PYTHONUNBUFFERED=1`.
- Command: `uvicorn app.main:app --host 0.0.0.0 --port 8000`. No `--reload`.
- Do not copy tests, `.venv`, `.env`, `__pycache__` into the image (`.dockerignore`).

### 3.3 Frontend image (multi-stage)

- Build stage: Node 22 (Vite 8 needs a modern Node). Copy `package.json` and `package-lock.json` first, `npm ci`, then copy sources and `npm run build`. If `package-lock.json` is missing, stop and tell the owner. Do not fall back to `npm install` silently.
- Serve stage: `nginx:alpine`. Copy `dist/` and `nginx.conf`.
- The build must not need any secret and must not embed any API key. The frontend uses the relative `/api` base.
- `.dockerignore` excludes `node_modules`, `dist`, `.git`, logs.

### 3.4 `nginx.conf` (this is where PWA and SPA problems live)

Requirements, each of them important:

- Listen on 80. Enable gzip for text assets (JS, CSS, JSON, SVG, manifest).
- **SPA fallback:** unknown paths serve `index.html` (`try_files $uri $uri/ /index.html`), so refreshing `/negotiation/<id>/review` or `/history` works. A missing file under `/assets/` must return a real 404, not `index.html` (avoid caching HTML as JS).
- `/sw.js`: `Cache-Control: no-cache` (must always be revalidated), correct JavaScript content type.
- `index.html`: `Cache-Control: no-cache`.
- `/assets/`: long-lived immutable caching (`public, max-age=31536000, immutable`).
- `/manifest.webmanifest`: content type `application/manifest+json`, `no-cache`.
- `/icons/` and `favicon.svg`: sensible short caching.
- **`/api/` proxy** to `http://api:8000` with `proxy_http_version 1.1`, standard forwarded headers, a read timeout of about 30 seconds (above the backend's 15 second AI timeout), and **no response caching**. Strip nothing the app needs. Keep the path as sent (`/api/...` stays `/api/...`), because the backend routes are under `/api`.
- `client_max_body_size` small (about 64k) to match the backend's request limits.
- Basic hardening headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`. **Do not add a Content-Security-Policy** unless you can verify it with a browser. A wrong CSP breaks the app silently. Mention this decision in the report.
- Do not expose nginx version (`server_tokens off`).
- Do not log request bodies.

### 3.5 Frontend `/api` assumptions

Confirm by reading the code (do not change it unless broken) that the frontend calls relative `/api/...` in production, that `VITE_API_BASE_URL` is unset in the Docker build, and that the service worker still bypasses `/api/*`. Report what you found.

---

## 4. Environment files and startup behaviour

### 4.1 `.env.example` (repo root)

Placeholders only, with comments in plain English:

```
# Copy to .env to customise. The app runs without this file, in demo mode.
WEB_PORT=8080
SARVAM_API_KEY=
AI_PROVIDER=
SARVAM_TRANSLATE_MODEL=mayura:v1
SARVAM_TRANSLATE_MODE=formal
SARVAM_CHAT_MODEL=sarvam-105b
REQUEST_TIMEOUT_SECONDS=15
```

A comment must say: leave `SARVAM_API_KEY` empty for demo mode; set `AI_PROVIDER=demo` to force demo mode even with a key; never commit `.env`. Keep `Backend/.env.example` consistent.

### 4.2 `.gitignore`

At minimum: `node_modules/`, `dist/`, `.env`, `.env.*` except `.env.example`, `.venv/`, `venv/`, `__pycache__/`, `*.pyc`, `.pytest_cache/`, `.DS_Store`, editor folders, logs. Confirm no secret, `.venv`, `node_modules` or `dist` is currently tracked. If anything tracked should be ignored, **report it and give the exact `git rm --cached` command. Do not run destructive git commands yourself.**

### 4.3 Startup without keys

With no `.env` and no environment variables set, `docker compose up --build` must start both services, `api` must report healthy in demo mode, and the UI must show the demo-mode banner.

### 4.4 Local (non-Docker) run instructions

The README documents the two-terminal development run (backend with uvicorn on port 8000, frontend with `npm run dev`), as used during development.

### 4.5 `scripts/smoke_test.sh`

A bash script that the owner runs **after** `docker compose up --build`, against `http://localhost:${WEB_PORT:-8080}`. Uses `curl` only. Prints PASS or FAIL per check and exits non-zero if any fail. Checks:

1. `GET /` returns 200 and the body contains the app root element (not the default nginx page).
2. `GET /negotiation/abc/review` returns 200 and `index.html` (SPA fallback).
3. `GET /assets/does-not-exist.js` returns 404 (not HTML).
4. `GET /sw.js` returns 200, a JavaScript content type, and `Cache-Control` containing `no-cache`.
5. `GET /manifest.webmanifest` returns 200 and content type `application/manifest+json`.
6. `GET /api/health` returns JSON with `"status":"ok"` and a mode of `demo` or `sarvam`, and the response contains no key-like text.
7. `POST /api/analyze-message` with a known demo phrase (take one from `Backend/README.md`'s sample list, hi-IN to mr-IN) returns a translation with `simulated` true when the mode is demo.
8. `POST /api/analyze-message` with an invalid language code returns a 4xx validation error.
9. `GET /api/` is not cached (no `Cache-Control: public` or long max-age).

The script prints the demo mode it detected. It never prints keys. It must work with only `curl` and standard shell tools, and quote JSON safely.

---

## 5. Final code quality pass

1. Run, and report real output for: frontend type check, lint, Vitest, build, bundle sizes; backend `python -m unittest discover -v` if possible (else NOT TESTED with the exact reason).
2. Lint warnings: Phase 6 introduced `set-state-in-effect` and Fast Refresh warnings. Review each one. Fix those that can cause real bugs (extra renders, stale state, loops). Leave harmless ones, and list them with a reason. Do not mass-disable lint rules.
3. Remove dead code, unused files, unused exports, unused dependencies (report, and tell the owner which `npm uninstall` to run if any). Do not run it yourself.
4. Search the whole repo for secrets, tokens, `sk_`-style strings and hardcoded keys. Report what you searched for and what you found.
5. Search for outdated statements: mentions of Tailwind, "Phase N" labels in user-facing UI, "coming in the next phase" copy that is no longer true, `localStorage`-only claims, "legal instrument". Fix copy that is wrong now.
6. Confirm `AGENTS.md` has the exact upper-case name and describes the real stack (plain CSS, no Tailwind).
7. Check accessibility basics once more at the source level: page titles per route, `lang` attributes, skip link, labelled controls. Do not claim browser verification you did not do.

---

## 6. README and documentation

### 6.1 `README.md` (repo root), required sections

1. **What it is** (2 to 3 plain sentences) and the problem it solves.
2. **Quick start:** `docker compose up --build`, then open `http://localhost:8080`. State that no keys are needed and that it starts in demo mode.
3. **Demo mode vs Sarvam mode:** how to add a key (`.env`), how to tell which mode is active (the banner), and how to force demo. Link `Backend/README.md` for the smoke test script and handover steps.
4. **Features**, divided honestly into: working and verified, working but not browser-verified by the author, and not implemented. No exaggeration.
5. **Architecture:** a Mermaid diagram of the real system (browser, nginx, FastAPI, providers, IndexedDB, service worker) and a short component list. Use the real structure, not the aspirational one from the original plan. Note WisprFlow is not implemented and why.
6. **How a negotiation works**, including the mutual confirmation rule and that the record is local and **not a legal contract or a signature**.
7. **Offline support:** what works offline, what needs internet, the one-visit requirement, and that service workers need HTTPS or localhost. Explain how to demo on a phone: `localhost` via Chrome remote debugging port forwarding, or an HTTPS tunnel. Plain `http://<LAN-IP>` will not give offline support or microphone access.
8. **Browser support:** voice recognition depends on the browser (Chrome works best, Firefox has none), needs internet, and Indian-language voices for playback vary by device.
9. **Local development** (without Docker) and **configuration table** of environment variables.
10. **Testing:** how to run frontend tests, backend tests and the smoke test, and a link or summary of the manual acceptance checklist results.
11. **Known limitations**, including: identity not verified on a shared device; AI-written Indic UI labels not reviewed by native speakers; demo phrase table is small; real Sarvam behaviour verified only if the owner has run `scripts/check_sarvam.py`; data stored unencrypted in the browser; no cross-device sync; legacy `localStorage` backup retained; no PNG icons if not produced.
12. **Project structure** and a short **phases history** pointing to `prompts/`.
13. **License**: only if a `LICENSE` file exists. Do not invent one. If none exists, write nothing about licensing, and mention in the report that the owner should choose one.

Rules: every claim in the README must be true and checked against the code. Do not write "fully tested" for anything that was not run. Mark each acceptance result honestly.

### 6.2 `scripts/count_lines.sh`

Counts non-blank, non-comment-only lines of meaningful original code in source files (`.ts`, `.tsx`, `.css`, `.js` template, `.py`, `.sh`, nginx and Docker files), excluding `node_modules`, `dist`, `.venv`, `__pycache__`, lock files, generated files and `prompts/`. Prints per-language and total counts. Report the real output. (Requirement: at least 300 lines. The expected result is in the thousands.)

### 6.3 `docs/DEMO_SCRIPT.md`

A short, practical script for presenting the project, using only things that actually work:

- Setup before the demo (start the stack, check the banner, one online visit so offline works).
- A 3 to 5 minute walkthrough with the exact phrases to type or say, taken from the demo phrase list: set up Hindi buyer and Marathi seller, product and quantity; an opening offer, a counteroffer; show translations with the "Demo (simulated)" badge; tracker; finish and review the deal; choose the price; both people confirm; show the agreement, print or copy.
- An offline moment: switch the network off, send a message, show "Waiting for internet", reconnect and watch it translate.
- Honest talking points: what is demo and what is real AI, and the limitations.
- A "if something goes wrong" section (backend down, no voice installed, microphone denied).
- State that the Indic phrase list and UI labels need review by a native speaker before presenting.

---

## 7. Final acceptance tests

Fill in the table in the report with real results. Items Codex cannot run are NOT TESTED and appear in a **manual checklist for the owner**, written as exact commands and expected results.

| No. | Acceptance test | Who can run it |
|---|---|---|
| 1 | `docker compose up --build` succeeds | Owner (needs Docker and network) |
| 2 | The exposed port shows the real application UI | Owner |
| 3 | Starts with no `.env` and no keys, demo mode | Owner |
| 4 | Demo mode supports a complete negotiation, to confirmed agreement | Owner |
| 5 | Offline text negotiation works after caching (production build) | Owner |
| 6 | A session survives a browser refresh | Owner |
| 7 | Negotiation terms are tracked | Owner |
| 8 | A deal summary is generated | Owner |
| 9 | Buyer and seller confirmation works, and edits clear confirmations | Owner |
| 10 | The interface is responsive and light-theme only | Owner |
| 11 | API and network errors are handled gracefully | Owner |
| 12 | At least 300 lines of meaningful original code | Codex (`count_lines.sh`) |
| 13 | `scripts/smoke_test.sh` passes against the running stack | Owner |
| 14 | No secrets in the repository or images | Codex (search) and Owner (`git status`) |

Do NOT mark any of tests 1 to 11 or 13 PASSED unless you actually ran them. In the sandbox they will be NOT TESTED, and that is acceptable.

---

## 8. Out of scope (do not build)

New product features, new pages, CI pipelines, Kubernetes or cloud deployment files, HTTPS or certificate setup inside the compose stack, authentication, databases or server-side persistence, backend API changes, changes to the voice or AI behaviour, any dependency changes beyond the pinned `requirements.txt`.

Do not create empty folders or placeholder files.

---

## 9. Independent review (separate pass)

Check as a skeptic: any way `docker compose up --build` needs a `.env`, a key or network access at runtime; the API port accidentally published; the key written into an image layer, a log or the frontend bundle; `index.html` served for missing JS assets; `/sw.js` or `index.html` cacheable for long; `/api` cached or rewritten; nginx and backend body limits mismatched; a healthcheck that assumes missing tools; README statements that are not true; claims of tested behaviour that were not run; stale docs mentioning Tailwind or old phases; tracked files that should be ignored; an `AGENTS.md` filename in the wrong case. Fix issues and re-check.

---

## 10. Report

Write `PHASE_7_REPORT.md` containing: summary and file list; every Docker, nginx and compose decision; what you verified by reading code versus by running; the table from section 7 with real statuses; real command output for type check, lint, tests, build, bundle size and line count; secret-search results; lint warning review; any bug fixes made during delivery preparation (with reasons); the owner's manual checklist with exact commands and expected results; known limitations.

## 11. Stop

When the report is written, STOP. This is the final phase. Do not add features.
