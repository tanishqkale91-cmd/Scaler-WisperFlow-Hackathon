# PHASE 3: LIVE CONVERSATION INTERFACE

Project: BHASHINI Negotiation Engine
App location: `Frontend/vite-project`
Prerequisite: Phase 2 (Negotiation Setup) is complete.

This is the authoritative specification for Phase 3. Implement Phase 3 ONLY. Follow `AGENTS.md` for the permanent rules. Styling is plain CSS with the existing tokens and primitives (there is no Tailwind). Do not add dependencies and do not run `npm install`.

---

## 1. Goal

The `/negotiation/:sessionId` page becomes a working conversation workspace. Two people share one phone and take turns. Each turn, the active speaker either speaks (voice) or types, reviews what was captured, and sends it. Messages are saved to the session and survive a refresh. The workspace has pause, resume and end controls that really change the session.

**There is no translation in this phase.** Translation and negotiation intelligence arrive in Phase 4. The UI must say so honestly and must never show a fake translation. Phase 3 stores and displays each message in the language it was spoken or typed in.

---

## 2. Carry-over fixes (do these first)

1. **Header overlap.** On the Phase 2 workspace page, the "Prototype in development" indicator sits partly hidden behind the sticky navbar. Fix the spacing so no content is covered by the sticky header, on every page. Check `/`, `/setup` and the workspace.
2. Confirm the navbar still shows either the hamburger or inline links, never both.

---

## 3. Scope (build only this)

### 3.1 Data model changes

Extend the session model (illustrative, refine and explain in the report):

```ts
type SessionStatus = "active" | "paused" | "ended";
type Speaker = "buyer" | "seller";
type InputMethod = "voice" | "text";

interface NegotiationMessage {
  id: string;
  sequence: number;              // 1, 2, 3 ... within the session
  speaker: Speaker;
  originalText: string;
  originalLanguageCode: LanguageCode;
  inputMethod: InputMethod;
  createdAt: string;             // ISO timestamp
}

// Added to NegotiationSession:
//   status: SessionStatus;
//   activeSpeaker: Speaker;
//   messages: NegotiationMessage[];
```

Rules:

- **Do not add** a translation field, offer fields, deal state or agreement state. Phase 4 adds them.
- **Backward compatibility is required.** Sessions saved by Phase 2 have no `status`, `activeSpeaker` or `messages`. The runtime validator must accept them and fill defaults (`status: "active"`, `activeSpeaker: "buyer"`, `messages: []`). An old session must open without being treated as "not found".
- Message ids use the existing id generator. `sequence` is assigned by the repository, not the UI.
- Original messages are never edited or deleted in this phase. Preserve the original message exactly. Trim leading and trailing whitespace only. Do not collapse internal whitespace.
- `originalLanguageCode` is copied from the speaker's language at send time.

### 3.2 Repository changes

Extend `SessionRepository` (keep UI dependent only on the interface):

- `appendMessage(sessionId, draft)`: read, append with the next sequence number, write, return the saved message or an error. 
- `updateSessionState(sessionId, { status?, activeSpeaker? })`.

Rules:

- Every storage call is wrapped in try/catch and returns a typed success or failure result. No silent failures.
- If a save fails, the UI keeps the user's text in the input, shows "Could not save this message on this device. Your text is still here.", and does NOT clear the composer or add the message to the feed.
- Guard against duplicate sends (double click, double tap, repeated Enter). One send action creates exactly one message.
- Quota errors from `localStorage` are handled like any other save failure.
- The localStorage implementation stays marked as temporary (Phase 6 replaces it with IndexedDB).

### 3.3 Speaker turns

- Show both participants clearly: name (or "Buyer" or "Seller" if no name was given) and language native name.
- A turn switcher with two large buttons marks who is speaking now. The active speaker is also stated in words, not only by colour.
- After a message is sent, the turn **switches automatically** to the other person, and this is announced in an `aria-live="polite"` region ("Now it is the seller's turn"). The user can switch back manually at any time.
- Languages are **fixed from setup** in this phase. No mid-session language change.

### 3.4 Composer: typing (fully working, built first)

- A multi-line text field with a visible label such as "Type a message as [speaker]".
- Max 500 characters, with a visible remaining-characters hint when near the limit.
- A large "Send" button. Disabled while the field is empty, while sending, and while the session is paused or ended.
- Ctrl+Enter or Cmd+Enter also sends. Plain Enter inserts a new line (mobile friendly). Say this in helper text.
- After a successful send, clear the field and return focus to it.
- Empty or whitespace-only text can never be sent.
- Text input must accept Devanagari, Bengali, Tamil and Telugu.

### 3.5 Composer: voice

Voice sits on top of the same composer. **Voice never sends automatically.**

1. User presses the large microphone button, starts listening.
2. Interim text is shown while the user speaks.
3. When recognition ends, the final transcript is **placed into the composer text field**, where the user can read, correct and then press Send.
4. Show this helper text near the field after a voice capture: "Check the words and numbers before sending. Voice recognition can make mistakes."

This review step is a deliberate safety decision: a misheard price or quantity could change the meaning of a negotiation.

Voice requirements:

- Recognition language is the **active speaker's BCP-47 tag from the central language config**. Never hardcode tags in components.
- States: idle, listening, processing, error, unsupported. Each has a clear text label, not just an icon.
- The mic button has `aria-pressed` or an equivalent, a changing accessible label ("Start speaking" / "Stop"), is at least 72px, and works with keyboard.
- Pressing the mic while listening stops it.
- Switching speaker, pausing, ending, or leaving the page while listening stops recognition cleanly (no leaked listeners).
- Plain-language error messages, each leading back to typing:
  - microphone permission denied
  - no microphone found
  - nothing heard ("We did not hear anything. Try again or type your message.")
  - recognition service/network error ("Voice needs an internet connection.")
  - language not supported by this browser
  - any other error (generic safe message, no raw error codes shown to users)
- If the browser has no speech recognition at all, show "Voice input is not available in this browser. You can type instead." and hide or disable the mic with that explanation. Typing must remain fully usable.
- If `navigator.onLine` is false, disable the mic with "Voice needs internet. You can still type." Do not build the full offline layer (Phase 6). Only this check.
- Secure-context note: browser speech recognition and microphone access normally work only on `https` or `localhost`. If `window.isSecureContext` is false, say that voice is unavailable on this connection and typing still works.

### 3.6 Voice adapter architecture

- Create a replaceable interface in its own module, for example `src/voice/types.ts`:
  - something like `VoiceRecognitionProvider` with `isSupported(languageTag)`, `start(options)`, `stop()`, and callbacks for interim result, final result, error and end.
- Provide one real implementation: `WebSpeechRecognitionProvider`.
- The conversation UI imports only the interface and a small hook (for example `useVoiceInput`). It must not reference `webkitSpeechRecognition` directly.
- Browser typings for the Web Speech API are not in all TypeScript DOM libs. Declare minimal local types. **No `any`.**
- **WisprFlow:** do not implement, mock or stub it. Its integration method is unverified. Mention in the report that the provider interface is where it would plug in if a supported integration is later confirmed.
- Do not create empty files for future providers.

### 3.7 Speech playback (SpeechSynthesis)

- Separate small module and interface (for example `SpeechOutputProvider`) with a browser SpeechSynthesis implementation.
- Each message card has a "Listen" button that reads the **original** message aloud in its original language. This is not translation playback.
- Voices load asynchronously. Handle `voiceschanged`. A "Listen" button is enabled only when the device has a voice matching that language. Otherwise show the button disabled with the text "No voice installed for this language on this device", or hide it and show that text. Never fail silently.
- Starting a new playback cancels the previous one. Leaving the page cancels playback.
- If SpeechSynthesis is missing entirely, hide Listen controls and show one short note.

### 3.8 Conversation feed

- Messages in chronological order, newest at the bottom.
- Each message card shows: speaker label (name or role), native language name, timestamp, original text, an "Typed" or "Spoken" tag, and the Listen control.
- Each card carries a subtle label "Original message".
- One clear persistent notice above the feed: "Translation is not available yet. Messages are shown as they were spoken or typed." Do not repeat long notices on every card.
- Empty state with plain guidance ("No messages yet. The buyer can speak first.").
- Newly added messages are announced politely to screen readers, and the feed scrolls to the newest message. Respect `prefers-reduced-motion` (no smooth scrolling then).
- Text is rendered only as text. Never `dangerouslySetInnerHTML`. Long unbroken text and long Indic text must wrap without overflow.

### 3.9 Session controls: pause, resume, end

- **Pause:** sets status `paused`, disables mic and Send, shows a clear "Paused" banner and a "Resume" button.
- **Resume:** sets status `active`.
- **End:** two-step inline confirmation ("End this negotiation? You will not be able to add more messages." with "Yes, end" and "Keep going"). Do not use `window.confirm`. On confirm, status becomes `ended`.
- When ended: composer is removed or disabled, feed stays readable, show "This negotiation has ended." and a link back to home. **Do not add a "Generate summary" or "Review deal" button.** It would be dead. Optionally state that deal review arrives in a later phase.
- Status changes are saved through the repository and survive refresh.
- If a status save fails, show an error and keep the previous state.

### 3.10 Session details panel

- A compact read-only panel with the Phase 2 details: participants and languages, product, quantity and unit, starting price with its source (labelled as context, not an offer).
- Desktop (wide screens): a side panel next to the conversation. Mobile: a collapsible `<details>` section above or below the feed, collapsed by default.
- **Do not build an offer tracker.** Do not show any extracted offers. At most one short honest line: "Offer tracking arrives in a later phase."

---

## 4. Out of scope (do not build, stub or fake)

Translation of any kind, Sarvam or other AI code, demo AI engine, offer or counteroffer extraction, negotiation state tracking, deal summary, confirmation, agreement states, history page, language change mid-session, editing or deleting messages, IndexedDB, service worker or PWA, FastAPI backend, Docker files, WisprFlow code, new dependencies.

Do not create empty folders or placeholder files for later phases.

---

## 5. Design requirements

- Light theme only, existing tokens and primitives, one restrained accent colour.
- Mobile-first. Layout on a 360px phone: session bar, turn switcher, feed, then composer near the bottom. Keep the composer and mic reachable without scrolling far. If the composer is sticky, respect safe-area insets and make sure it never covers the last message or the sticky navbar.
- 44px minimum tap targets (mic 72px or more). Visible focus. WCAG AA contrast.
- Distinguish buyer and seller messages by label, alignment or border, not by colour alone.
- Plain language, no jargon, no hype. No claims that translation, AI or offline mode work.
- No heavy animation. A subtle listening indicator is allowed and must stop under `prefers-reduced-motion`.
- Status and errors use `role="status"` or `role="alert"` appropriately.

---

## 6. Architecture rules

- Separate modules for: message and session types, repository, voice recognition provider, speech output provider, hooks, and conversation components.
- UI components depend on interfaces, never on `localStorage`, `webkitSpeechRecognition` or `speechSynthesis` directly.
- Language tags, unit labels and speaker labels come from config or helpers, not inline JSX strings repeated across files.
- TypeScript strict, no `any`. No new dependencies. Inspect existing files before editing.
- Remove listeners and timers in effect cleanups.
- Keep components small. The workspace page should compose components, not contain all logic.

---

## 7. Acceptance criteria

1. A Phase 2 session (saved before this phase) opens in the workspace without errors and gets default `messages`, `status` and `activeSpeaker`.
2. Typing a message as the buyer and sending adds one buyer message with the buyer's language code, then switches the turn to the seller with an announcement.
3. The seller can reply the same way. Order and sequence numbers are correct.
4. Empty or whitespace-only text cannot be sent. 500+ characters cannot be sent.
5. Devanagari, Bengali, Tamil and Telugu text can be typed, saved and displayed correctly.
6. Messages persist after a browser refresh, in the same order.
7. Double-clicking Send creates exactly one message.
8. If saving fails, the typed text stays in the field and an error is shown. No ghost message appears.
9. Manual switching of the active speaker works.
10. Pause disables mic and Send. Resume re-enables them. Both persist across refresh.
11. End requires the two-step confirmation, then locks the composer. Ended state persists across refresh. No dead "summary" button exists.
12. Voice, where supported: pressing the mic listens, shows interim text, puts the final transcript into the text field and does NOT send automatically. The helper text about checking numbers appears.
13. Voice recognition uses the active speaker's language tag from config.
14. Each voice error state in section 3.5 shows its plain message and leaves typing usable.
15. With no speech recognition support (for example Firefox), the UI shows the unavailable message and typing works fully.
16. Listen plays the original message when a matching voice exists, and shows the no-voice message otherwise. A new playback cancels the old one.
17. No content is hidden behind the sticky navbar. No horizontal scroll at 360px. Long messages wrap.
18. Keyboard-only completion of a full exchange works (switch turn, type, send, pause, resume, end).
19. Type check, lint and build pass. No new dependencies. Bundle sizes are reported.
20. No translation, offer tracking, deal summary or other Phase 4+ feature exists.

---

## 8. Verification (run each, do not assume)

1. Type check, lint, `npm run build`. Report real output and bundle sizes.
2. Walk through criteria 1 to 11 and 17 to 18 in a browser if available.
3. Voice criteria (12 to 16): the test browser may not offer real microphone input. You may temporarily stub `window.SpeechRecognition` and `speechSynthesis` in a **temporary test build or console script** to exercise each state, then revert completely, as was done for the storage failure test in Phase 2. State clearly that stubbed tests prove UI states only, not real recognition accuracy. Mark real-microphone checks NOT TESTED if you cannot perform them.
4. Simulate a save failure for criterion 8 the same way, then revert.
5. If the browser viewport cannot be resized, mark the responsive items NOT TESTED. The project owner will test them.
6. Do not fabricate results. Anything not run is NOT TESTED.

---

## 9. Independent review (separate pass)

Re-read your own work as a skeptical reviewer. Check for: scope creep, any fake or implied translation, auto-sending of voice text, messages that can be lost or duplicated, UI depending directly on browser APIs, unescaped text, listeners that are never removed, dead buttons, hardcoded language tags or labels in JSX, unreadable states for screen readers, content hidden behind the navbar, unused files or dependencies. Fix issues and re-run affected checks.

---

## 10. Report

Write `PHASE_3_REPORT.md` containing:

- Summary and file tree of what was added or changed.
- Final session and message model, with changes from the illustrative one and reasons.
- How backward compatibility with Phase 2 sessions was handled.
- Decisions made where this spec left a choice open.
- Results table for every acceptance criterion: PASSED, FAILED or NOT TESTED, with evidence. Mark stubbed tests as "PASSED (stubbed)".
- Known limitations (including: Web Speech support varies by browser and language, needs internet, and needs https or localhost; localStorage is temporary).
- Notes for Phase 4 (where translation and extraction attach) and Phase 6 (what to swap).
- Confirmation that no Phase 4+ features were implemented.

---

## 11. Stop

When the report is written, STOP. Do not begin Phase 4.
