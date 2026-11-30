# BHASHINI Negotiation Engine

BHASHINI is a prototype for farmers, traders and small businesses who negotiate across languages on one shared phone. It displays each participant’s words and available translation, tracks proposed terms, and requires both participants to confirm the same current deal terms. The frontend detects either the original backend or the AI team backend from `/api/health`.

## Quick start

Install Docker Engine and Docker Compose, then run from the repository root:

```sh
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). The app does not need a key and starts in demo mode unless provider settings in the environment select Sarvam. The first image build needs Docker access to the base images and frontend package registry; the running demo itself makes no external AI requests. Stop the stack with `Ctrl+C`; use `docker compose down` to remove its containers and network.

## Demo mode and Sarvam mode

With `SARVAM_API_KEY` empty, the original backend selects its deterministic demo provider. The health banner identifies demo mode and sample translations use the **Demo (simulated)** label. That demo handles only a small phrase table. The AI team backend behaves differently: its demo translation echoes the original message, which this app does not present as a translation. AI team demo mode does not translate deal terms.

To configure Sarvam, copy `.env.example` to `.env`, put the key only in `SARVAM_API_KEY`, and restart the stack. The original backend also supports `AI_PROVIDER=demo`; the AI team backend selects its mode from whether `SARVAM_API_KEY` is present. The banner says Sarvam is connected only after a live message response or a live mode reported by health. Never put a backend key in frontend configuration or commit `.env`. See the [original backend handover](Backend/README.md#handover-connecting-sarvam) for its provider setup and smoke test.

## Features and verification status

### Working and verified by automated logic tests

Vitest covers pure deal and offline/persistence logic, including money and confirmation transitions, migration planning, sync ordering and history summaries; 17 tests passed in this delivery run. Backend unit tests cover schemas, demo translation, verification, endpoints and mocked Sarvam behavior, but could not run in this environment because FastAPI and Pydantic are unavailable. These tests do not constitute browser verification or a full Docker-stack acceptance run.

### Implemented; browser checks remain unverified

The app includes session setup, typed conversation, optional browser speech input and playback, translation and negotiation tracking, editable deal terms, bilateral review and confirmation, local history, IndexedDB persistence with fallbacks, and a service-worker offline shell. These user flows, responsive widths, Indic font rendering, voice availability and offline behavior still need manual browser checks; see [`PHASE_7_REPORT.md`](PHASE_7_REPORT.md).

### Not implemented

There is no account or identity verification, cross-device session synchronization, payment or external messaging. The AI team backend stores submitted messages and AI outputs, but does not provide cross-device session synchronization. WisprFlow is not integrated: this prototype currently uses browser Web Speech APIs for optional voice input and browser speech synthesis for playback; no WisprFlow integration or API has been built.

## Architecture

```mermaid
flowchart LR
  Browser[React and TypeScript app]
  IDB[(IndexedDB sessions)]
  SW[Hand-written service worker]
  Nginx[nginx static host and API proxy]
  API[FastAPI]
  Select[Provider selection in backend config]
  Demo[Demo phrase provider]
  Sarvam[Sarvam provider]
  Browser --> IDB
  SW -. caches app shell; bypasses /api .-> Browser
  Browser -->|same-origin /api| Nginx
  Nginx -->|/api, unchanged path| API
  API --> Select
  Select --> Demo
  Select --> Sarvam
```

- `Frontend/vite-project/src/` contains the React UI, deal logic, API client, and persistence/repository code.
- `Frontend/vite-project/sw/sw.template.js` is emitted as `dist/sw.js` by the Vite build plugin.
- `Frontend/vite-project/nginx.conf` serves the built app and proxies `/api/` to the internal `api` service.
- `Backend/app/` contains FastAPI schemas, configuration, provider selection and providers.
- `Backend/tests/` contains backend unit tests. `Frontend/vite-project/src/**/*.test.ts` contains pure logic tests.

The API container is internal to the Compose network; only nginx publishes a host port. Local sessions and confirmation records are kept in browser storage. When the AI team backend is selected, submitted message text and AI outputs are also stored in its SQLite database. Browser storage is not the only copy of those messages.

## How a negotiation works

Create a session by choosing the participants’ languages, product or service and quantity. Each person takes turns typing or using available browser speech recognition. The app detects the backend flavor from `/api/health`. The original backend provides its existing translation and analysis flow. The AI team backend stores submitted message text and performs analysis; when live, it can translate messages, while its no-key mode echoes text and is labelled as having no translation. Deal terms cannot be translated through that backend. Suggested terms are not automatically accepted as deal terms: participants review and choose them. At deal review, both parties confirm the same current terms locally; server deal and confirmation responses are ignored. Editing terms clears earlier confirmations. The resulting local record is **not a legal contract or a signature**.

## Offline support

After one successful online visit in a supported browser, the service worker caches the app shell and can return it when disconnected. Saved sessions are held in browser storage. Translation, AI analysis, health checks and browser speech recognition need their respective network/service/browser support; new AI translations cannot be completed offline. Legacy `localStorage` data is retained as a backup during migration. Messages sent to the AI team backend are stored on that server as well.

## Privacy

Negotiation sessions and final confirmations are stored locally in the browser. When the AI team backend is selected, every message submitted for AI processing is also stored by that server with its translation and analysis in SQLite. The app shows this server-storage notice in its AI status banner. The AI team's hosting retention, access controls and deletion process are **unclear from the supplied code**; ask the project owner or AI team before sending sensitive negotiation text. The original backend has a different storage implementation, so do not assume the AI team's retention behavior applies to it.

Service workers and microphone access require a secure context: HTTPS or localhost. For a USB-connected Android phone, forward the development/demo computer port with Chrome remote debugging, for example:

```sh
adb reverse tcp:8080 tcp:8080
```

Then open `http://localhost:8080` on the phone. An HTTPS tunnel is another option. Plain `http://<LAN-IP>` does not provide the secure context required for service-worker offline support or microphone access.

## Browser support

Voice recognition depends on browser support; Chrome is the intended best-supported option, while Firefox does not provide the Web Speech recognition API used here. Recognition requires internet and browser permission. Speech synthesis and installed Indian-language voices vary by device. Browser behavior has not been verified by the author for this delivery phase; see the report for the exact manual checks.

## Local development

Use two terminals from the repository root. The Python virtual environment is expected at `Backend/.venv` and dependencies are pinned in `Backend/requirements.txt`.

Terminal 1:

```sh
cd Backend
.venv/bin/python -m uvicorn app.main:app --reload --port 8000
```

Terminal 2:

```sh
cd Frontend/vite-project
npm run dev
```

Vite proxies `/api` to `http://localhost:8000` by default. Override with `VITE_API_PROXY_TARGET` for the dev proxy. The production frontend uses the relative `/api` base; Docker does not set `VITE_API_BASE_URL`.

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `WEB_PORT` | `8080` | Host port published by the web container. |
| `SARVAM_API_KEY` | empty | Server-side Sarvam key; empty selects demo mode. |
| `AI_PROVIDER` | empty | Set to `demo` to force the demo provider. Otherwise a configured key selects Sarvam. |
| `SARVAM_BASE_URL` | `https://api.sarvam.ai` | Sarvam API base URL. |
| `SARVAM_TRANSLATE_MODEL` | `mayura:v1` | Sarvam translation model. |
| `SARVAM_TRANSLATE_MODE` | `formal` | Sarvam translation mode. |
| `SARVAM_CHAT_MODEL` | `sarvam-105b` | Sarvam extraction/chat model. |
| `REQUEST_TIMEOUT_SECONDS` | `15` | Backend provider request timeout. |
| `ALLOWED_ORIGINS` | `http://localhost:5173` | Comma-separated backend CORS origins for local development. |
| `VITE_API_PROXY_TARGET` | `http://localhost:8000` | Vite dev/preview proxy target; not a Docker build setting. |
| `VITE_API_BASE_URL` | `/api` | Frontend API base; leave unset for the production reverse proxy. |

Copy `.env.example` to `.env` to customize Compose values. Compose passes defaults directly, so the file is optional.

## Testing

Run from each relevant directory:

```sh
cd Frontend/vite-project
npx tsc -b --pretty false
npm run lint
npm run test
npm run build
```

```sh
cd Backend
.venv/bin/python -m unittest discover -v
```

From the repository root, the backend test command is:

```sh
cd Backend && .venv/bin/python -m unittest discover -v
```

After starting Compose, run the HTTP smoke checks from the repository root:

```sh
./scripts/smoke_test.sh
```

Set `WEB_PORT` if Compose publishes a different port. See [`PHASE_7_REPORT.md`](PHASE_7_REPORT.md) for this delivery’s actual command outputs, unrun acceptance tests and the exact owner checklist.

## Known limitations

- Identity is not verified on a shared device; anyone with access to the device may see its saved sessions.
- When the AI team backend is selected, it stores submitted original message text, translated text and analysis in SQLite. Do not assume all negotiation data stays on this device. That backend has no translation-only endpoint, so the frontend does not send deal-term translation requests to it.
- AI-written Indic UI labels and the demo phrase table have not been reviewed by native speakers.
- Demo translation supports only the small exact phrase table in [`Backend/README.md`](Backend/README.md#demo-mode-sample-phrases).
- Real Sarvam behavior has only been tested against mocked responses so far. Verify again using `Backend/scripts/check_sarvam.py` after an authorized key is supplied.
- Negotiation data in browser storage is unencrypted, is not synchronized across devices, and can be cleared by the browser. The AI team backend separately stores submitted messages and AI output; its host disk may be ephemeral, so server data persistence across restarts is not guaranteed. Legacy `localStorage` data is retained as a backup.
- No PNG icons have been produced; the app references SVG icons.
- Service-worker install/update, browser accessibility, responsive layout, Indic rendering, voice and offline end-to-end behavior need manual testing.

## Project structure and phases

```text
Backend/                    FastAPI app, providers, tests and Sarvam handover
Frontend/vite-project/      React app, pure logic tests, PWA and nginx delivery config
Frontend/prompts/           Phase specifications
docs/                       Presentation walkthrough
scripts/                    Delivery smoke test and source line counter
docker-compose.yml          Internal API plus host-published nginx web service
```

The project was built in phases described in [`Frontend/prompts/`](Frontend/prompts/): foundation and homepage, negotiation setup, live conversation, AI and negotiation intelligence, deal summary and confirmation, offline and persistence, then Docker testing and delivery. Phase reports record what was and was not verified at each stage.
