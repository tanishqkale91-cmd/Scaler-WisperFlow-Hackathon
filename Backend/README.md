# BHASHINI backend

The API runs locally with FastAPI and defaults to the deterministic demo provider. The demo needs no key and makes no outside network requests. The frontend Vite proxy forwards `/api` to `http://localhost:8000` by default. Start the backend from this directory with `uvicorn app.main:app --reload --port 8000` and start the frontend from `../Frontend/vite-project` with its existing `npm run dev` script.

Create `.env` from `.env.example` when configuring a provider. Install the packages in `requirements.txt` into the project virtual environment using your normal environment setup; this repository does not vendor Python packages.

## Handover: connecting Sarvam

For a local backend run, put `SARVAM_API_KEY=...` in `Backend/.env` and restart the backend. For Docker Compose, put the key in the repository-root `.env` (see the root `.env.example`) and recreate the API container with `docker compose up -d --force-recreate api`; Compose does not pass `Backend/.env` into the container. These are configuration-only changes. To keep demo mode explicitly selected, set `AI_PROVIDER=demo`; otherwise a configured key selects Sarvam. The key is read server-side and is never sent to the browser or written to logs.

Run the one-time provider smoke test from `Backend/` after setting the key:

```sh
python scripts/check_sarvam.py
```

It makes one Hindi-to-Marathi translation request and one extraction request through the real `SarvamProvider`. It prints only pass/fail and response-shape counts, never the key or message response. Do not run it without an authorized key and network access.

Then check the UI:

1. The health banner says **Sarvam AI connected**.
2. Send a Hindi message while the other participant is set to Marathi; a translation appears.
3. The translation badge says **Sarvam AI**.
4. Send a price phrase such as “I offer 20 rupees per kg.” and confirm the tracker picks up the price suggestion.

Settings that may need adjustment for the account or deployment are `SARVAM_TRANSLATE_MODEL`, `SARVAM_CHAT_MODEL`, `SARVAM_TRANSLATE_MODE`, `SARVAM_BASE_URL`, and `REQUEST_TIMEOUT_SECONDS`. `ALLOWED_ORIGINS` controls browser origins for the API. Never put the key in a frontend `.env` file.

Safe API error codes are: `timeout` (provider call exceeded the configured timeout), `ai_unavailable` (network or provider server unavailable), `ai_rate_limited` (rate limit remained after one retry), `ai_auth_error` (provider rejected the key), `ai_bad_response` (unexpected provider response), and `demo_phrase_unknown` (the demo phrase table does not cover the message). Translation and extraction errors remain visible as unavailable/failed UI states; the API never silently substitutes demo output for Sarvam.

**The Sarvam provider has only been tested against mocked responses. No real Sarvam API behavior has been tested.**

## Text translation endpoint

`POST /api/translate-text` accepts one to six short items (`id`, `text`) and explicit `sourceLanguageCode` and `targetLanguageCode`. Each item returns its own `done`, `not_needed` or `failed` status, provider/simulation labels, and a safe error code. Same-language items do not call the provider. Demo mode only translates the phrase table below; unsupported text returns `demo_phrase_unknown`. Sarvam errors never switch to demo output. Term text is not logged.

## Demo mode sample phrases

The demo translator handles the following exact phrases (matching ignores case, repeated whitespace, and terminal punctuation). For offers, replace `{number}` with a numeric amount. The English, Hindi, Marathi, Bengali, Tamil, and Telugu offer templates all use the unit wording shown below.

| Language | Exact supported phrases |
|---|---|
| English (`en-IN`) | `Hello.`; `How much does it cost?`; `Can you give a discount?`; `I accept.`; `I cannot accept.`; `Please repeat.`; `The onions must be good quality.`; `I can accept if the onions are good quality.`; `I offer {number} rupees per kg.` |
| Hindi (`hi-IN`) | `नमस्ते।`; `इसकी कीमत कितनी है?`; `क्या आप छूट दे सकते हैं?`; `मैं स्वीकार करता हूँ।`; `मैं स्वीकार नहीं कर सकता।`; `कृपया दोहराएँ।`; `प्याज़ अच्छी गुणवत्ता के होने चाहिए।`; `प्याज़ अच्छी गुणवत्ता के हों तो मैं मान सकता हूँ।`; `मैं {number} रुपये प्रति किलो देता हूँ।` |
| Marathi (`mr-IN`) | `नमस्कार.`; `याची किंमत किती आहे?`; `तुम्ही सूट देऊ शकता का?`; `मी मान्य करतो.`; `मी स्वीकारू शकत नाही.`; `कृपया पुन्हा सांगा.`; `कांदे चांगल्या दर्जाचे असावेत.`; `कांदे चांगल्या दर्जाचे असतील तर मी मान्य करू शकतो.`; `मी प्रति किलो {number} रुपये देतो.` |
| Bengali (`bn-IN`) | `নমস্কার।`; `এটার দাম কত?`; `আপনি কি ছাড় দিতে পারেন?`; `আমি রাজি।`; `আমি মেনে নিতে পারি না।`; `দয়া করে আবার বলুন।`; `পেঁয়াজ ভালো মানের হতে হবে।`; `পেঁয়াজ ভালো মানের হলে আমি রাজি হতে পারি।`; `আমি প্রতি কেজি {number} টাকা দিচ্ছি।` |
| Tamil (`ta-IN`) | `வணக்கம்.`; `இதன் விலை என்ன?`; `தள்ளுபடி தர முடியுமா?`; `நான் ஏற்கிறேன்.`; `என்னால் ஏற்க முடியாது.`; `மீண்டும் சொல்லுங்கள்.`; `வெங்காயம் நல்ல தரமாக இருக்க வேண்டும்.`; `வெங்காயம் நல்ல தரமாக இருந்தால் நான் ஏற்கலாம்.`; `நான் கிலோவுக்கு {number} ரூபாய் தருகிறேன்.` |
| Telugu (`te-IN`) | `నమస్కారం.`; `దీని ధర ఎంత?`; `మీరు తగ్గింపు ఇవ్వగలరా?`; `నేను అంగీకరిస్తున్నాను.`; `నేను అంగీకరించలేను.`; `దయచేసి మళ్లీ చెప్పండి.`; `ఉల్లిపాయలు మంచి నాణ్యతగా ఉండాలి.`; `ఉల్లిపాయలు మంచి నాణ్యతగా ఉంటే నేను అంగీకరించగలను.`; `నేను కిలోకు {number} రూపాయలు ఇస్తాను.` |

**This phrase table was written by an AI assistant and has NOT been reviewed by a native speaker.** Use it only for prototype demonstrations. Unsupported phrases return a clear demo limitation; the demo does not pretend to translate arbitrary text.

### Scripted demo sequence

Use five separate messages, alternating the active speaker: `I offer 20 rupees per kg.` (opening offer), `I offer 25 rupees per kg.` (counteroffer), `I can accept if the onions are good quality.` (conditional acceptance), `The onions must be good quality.` (quality term), and `Maybe tomorrow, let's see.` (unclear reference). The first four are in the exact phrase table above; the last intentionally demonstrates the honest unsupported-translation message while its heuristic can flag the clarification. Buyer/seller labels come from the selected speaker in the UI, not from the phrase.
