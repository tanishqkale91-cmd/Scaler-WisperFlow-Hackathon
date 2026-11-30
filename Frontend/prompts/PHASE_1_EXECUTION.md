# PHASE 1 EXECUTION: Foundation and Homepage

Implement Phase 1 ONLY. Do not implement any other phase.

## 1. Read first (before writing code)
1. `prompts/PHASE_1_FOUNDATION_AND_HOMEPAGE.md` is the authoritative spec.
2. Every image in the UI reference/assets directory. Write a 5-10 line summary of the visual language (layout, spacing, type scale, borders, colors, button style).
3. `package.json`, `vite.config.*`, `tsconfig*`, the Tailwind setup (check the installed version and use its config style), and the `src/` tree.

If this file and the spec conflict, the spec wins, EXCEPT for section 6. List every conflict in the report.

## 2. Scope (build only this)
- Design tokens and centralized theme (Tailwind config / CSS variables).
- Primitives: Button, Container, Section, Card, plus only what the homepage truly needs.
- Layout: responsive Navbar and Footer.
- Homepage sections in order: Navigation, Hero, How It Works, Features, Supported Languages, Final CTA, Footer.
- React Router: `/` (Home), `/setup` (honestly labelled placeholder), and a NotFound route.
- Centralized typed language config for Hindi, Marathi, Bengali, Tamil, Telugu, English: code, English name, native name, BCP-47 tag. The Supported Languages section renders from this config. No language selectors or language logic yet.

## 3. Out of scope (do not build, stub or fake)
Setup form, conversation UI, voice / Web Speech / SpeechSynthesis, any AI or Sarvam code, FastAPI backend, IndexedDB, service worker / PWA, deal summary or confirmation, history page, Docker files. Do not create empty folders or placeholder files for these. Only added dependency allowed by default: `react-router-dom`.

## 4. Homepage content rules
- Every button and link works or is visibly disabled with "Coming soon". The primary "Start Negotiation" CTA goes to `/setup`.
- Copy must not claim translation, voice, AI, offline mode or confirmation currently work. Describe what the product is designed to do. Include a small "Prototype in development" indicator.
- How It Works steps: choose languages, set product and quantity, take turns speaking on one shared phone, see translations and tracked offers, review the deal summary, both sides confirm. Make the two-sided confirmation visibly prominent.
- Features: voice-first shared-phone negotiation, offer and counteroffer tracking, neutral mediator that never invents terms, mutual confirmation, low-connectivity design, demo mode without API keys. Label planned features as planned.
- Supported Languages: native-script name (हिन्दी, मराठी, বাংলা, தமிழ், తెలుగు, English) plus English name, and a note that more languages can be added.
- Tone: plain, respectful, no jargon, no hype, suitable for users with limited digital literacy.
- Copy and content data live in their own modules, not inline in JSX.

## 5. Design requirements
- Light theme only, white and light neutral backgrounds, subtle borders, consistent spacing, one restrained accent color.
- Mobile-first, 44px minimum tap targets, WCAG AA contrast, visible focus states, semantic landmarks, correct heading order, skip-to-content link, `lang` attributes on Indic text, aria labels where needed.
- No gradient-heavy hero, glassmorphism, decorative illustrations, heavy animation, or generic AI-SaaS look. Respect `prefers-reduced-motion`.
- System font stack with fallbacks covering Devanagari, Bengali, Tamil, Telugu (Noto Sans variants, then system sans-serif). No external font CDN.
- Hand-written inline SVG icons, no icon library.
- Follow the UI reference images for visual guidance. The flow diagram image is dark-themed: use its CONTENT and step order only, not its colors.

## 6. Overrides (take precedence over the spec)
- No external font loading.
- Vite `base` stays `/`, BrowserRouter is used. Note in the report that Docker/nginx will need an SPA fallback in Phase 7.
- TypeScript strict stays on. No `any`.

## 7. Verification (actually run each, do not assume)
1. Install dependencies.
2. Type check (`tsc --noEmit` or equivalent).
3. Lint, if configured.
4. `npm run build`. Report JS and CSS bundle sizes (gzipped if shown).
5. Serve the production build (`npm run preview`) and confirm `/`, `/setup` and an unknown route respond.
6. Rendered-output checks at 360, 390, 768 and 1280px: horizontal scroll, overlap, clipped text, contrast, tap targets. If a headless browser is not available, you may add Playwright as a devDependency ONLY for this purpose and justify it. If you cannot run a browser, mark these NOT TESTED. Do not guess from the code.
7. Check every link and button behaves as intended.
8. Check Indic scripts render without tofu boxes, if a browser is available. Otherwise NOT TESTED.
9. Keyboard focus order and visibility, if testable. Otherwise NOT TESTED.

If the sandbox blocks network access and `npm install` fails, stop, report exactly what failed, and do not pretend the rest was verified.

## 8. Independent review (separate pass after implementation)
Re-read your own work as a skeptical reviewer: scope creep, dead buttons, false claims, hardcoded language data in JSX, unused dependencies or files, accessibility gaps, deviations from the references, hardcoded secrets. Fix issues, then re-run any affected verification.

## 9. Report
Write `PHASE_1_REPORT.md` with:
- Summary and file tree of what was added or changed.
- UI reference summary and how it was applied.
- Dependencies added, each with its reason.
- Spec conflicts found and resolutions.
- Results table for every verification item: PASSED, FAILED or NOT TESTED, with evidence.
- Known limitations and unfixed issues.
- Confirmation that no Phase 2+ features were implemented.

## 10. Stop
When the report is written, STOP. Do not begin Phase 2.