# BHASHINI demo script (3–5 minutes)

The demo phrases below are exact entries from the backend phrase table. The phrase table and Indic UI labels were written by an AI assistant and have **not** been reviewed by a native speaker. Have a fluent reviewer check them before presenting.

## Before the demo

1. From the repository root, run `docker compose up --build`.
2. Open `http://localhost:8080` and confirm the health banner reports demo mode.
3. Visit the app once while online so the production service worker can cache its shell. Do not claim offline readiness unless the app itself reports that it is ready.

## Walkthrough

1. Start a negotiation. Set the buyer language to Hindi (`hi-IN`), the seller language to Marathi (`mr-IN`), choose **onions**, and enter a quantity such as **10 kg**.
2. As the buyer, enter: **`मैं 20 रुपये प्रति किलो देता हूँ।`** The app should show the translation as **Demo (simulated)** when the phrase is recognized.
3. Switch the active speaker to the seller and enter: **`मी प्रति किलो 25 रुपये देतो.`** Point out the conversation and negotiation tracker. The AI analysis is simulated in demo mode.
4. As the buyer, enter: **`प्याज़ अच्छी गुणवत्ता के होने चाहिए।`** Show that a translated message and term suggestion do not themselves set the deal terms.
5. Finish and review the deal. Manually choose **20** or **25** as the price; do not imply the AI selected a final price. Review the terms, then confirm as the buyer and seller in turn. Show that the deal status requires both confirmations on the same current terms.
6. Show the agreement record. Try **Copy text** or **Print** if available on the current browser. Explain that this is a local record, not a legal contract or signature.

## Offline moment

After the successful online visit, disconnect the network in browser developer tools. Open the cached app/session and type a message. It should remain saved and show **Waiting for internet** for translation. Reconnect and observe eligible pending/offline work being retried. Do not promise offline translation or voice recognition.

## Talking points

- The no-key provider is a deterministic, limited demo phrase table. It is marked simulated and does not claim to be real AI.
- Sarvam is a separate backend provider and needs an authorized key; its real behavior has not been checked against the live service in this project yet.
- The app is built for two people sharing a device; it does not verify either person’s identity or sync records between devices.
- Data in the browser is unencrypted, and browser speech support and Indic voices vary by device.

## If something goes wrong

- **Backend down:** check the backend health banner and container logs, then restart with `docker compose up --build`. Do not claim the translation completed if it did not.
- **No voice available:** use the keyboard to enter the phrase; voice input is optional and depends on browser support.
- **Microphone denied:** allow microphone access in browser site settings on localhost/HTTPS, reload, or continue by typing.
- **A phrase is unsupported:** explain that demo translation covers only its published phrase table and use one of the exact examples above.
