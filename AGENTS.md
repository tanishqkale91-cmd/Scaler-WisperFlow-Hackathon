# AGENTS.md: BHASHINI Negotiation Engine

Voice-first multilingual negotiation assistant for Indian farmers, traders and small businesses. Hackathon project built in strict phases.

## Permanent rules
- Work on ONE phase at a time. Read the phase spec in `prompts/` before coding. Never implement future-phase features.
- Inspect existing files before editing. Do not overwrite working code blindly.
- Stack: React + TypeScript (strict, no `any`) + Vite + the existing plain CSS styles, design tokens, and shared primitives. Backend (later phases): Python + FastAPI.
- Light theme only. Mobile-first. Low-end device friendly: no external font CDNs, no heavy assets, minimal dependencies. Every added dependency needs a one-line justification.
- Never hardcode secrets. Use environment variables. The app must run with no API keys (demo mode, later phases).
- No dead or deceptive UI. A control must work, or be visibly disabled with a "Coming soon" label.
- No false claims in copy or reports. Never state an unbuilt feature works.
- Never fabricate test results. Mark anything not run as NOT TESTED.
- Keep UI, config/data, AI providers and voice providers in separate modules.
- Product principle: a deal is never finalized unless BOTH buyer and seller explicitly confirm.
- When the phase is complete and the report is written, STOP and wait for approval.
