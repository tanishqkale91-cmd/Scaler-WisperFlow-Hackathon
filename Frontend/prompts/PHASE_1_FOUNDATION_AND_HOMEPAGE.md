# PHASE 1: BHASHINI NEGOTIATION ENGINE
## Project Foundation, Design System & Homepage

### ROLE

Act as a senior frontend architect, product designer, UI/UX engineer and design systems specialist.

You are building **BHASHINI Negotiation Engine**, a voice-first multilingual negotiation assistant for Indian buyers and sellers.

This is Phase 1 of a larger, carefully staged implementation. Your responsibility is to establish a high-quality, scalable frontend foundation and implement the homepage.

Do not rush into implementing future phases.

---

## 1. FIRST: INSPECT THE EXISTING PROJECT

Before writing or modifying code:

1. Inspect the complete project directory.
2. Inspect all files inside `assets/`, especially uploaded UI reference images.
3. Open and visually inspect every relevant reference image.
4. Identify the design patterns, typography, spacing, layout, colors, component styles, borders, shadows, navigation and visual hierarchy.
5. If the Impeccable skill or other relevant design/frontend skills are available, read and apply their instructions before implementation.
6. Check the installed dependencies and existing project configuration.

**Important:** The uploaded reference images are the primary visual guidance. Do not blindly copy them. Extract their design language and adapt it to BHASHINI's product requirements.

Do not invent a completely different design direction.

If a reference conflicts with an explicit requirement in this prompt, follow the explicit requirement.

Do not begin implementation until you have inspected the references and understood the existing project.

---

## 2. PRODUCT CONTEXT

BHASHINI Negotiation Engine helps people negotiate across Indian languages.

Example:

- A farmer speaks Marathi.
- A trader understands Hindi.
- The farmer proposes a price.
- The trader responds with a counteroffer.
- The system communicates both messages in the other participant's language.
- Negotiation terms are tracked.
- Both participants eventually review and confirm the agreement.

The product is designed for:

- Farmers and mandi traders.
- Wholesalers and retailers.
- Local shopkeepers.
- Small businesses.
- Inter-state buyers and sellers.
- Transporters and other service providers.

The application must be simple enough for users with limited digital literacy.

This is not a generic translation application. It is a negotiation assistant.

---

## 3. PHASE 1 SCOPE

Implement only:

1. Project foundation.
2. Frontend architecture.
3. Design system.
4. Reusable UI components.
5. Global layout and navigation.
6. Responsive homepage.
7. Basic navigation and functional interactions.
8. Initial loading, empty and error states where relevant.

Do not implement:

- Actual speech recognition.
- Sarvam AI integration.
- WisprFlow integration.
- Translation processing.
- Negotiation intelligence.
- Backend APIs.
- Database integration.
- Deal confirmation logic.
- Offline synchronization.
- Authentication.

These belong to later phases.

You may create clean interfaces, placeholders and service boundaries for future integration, but do not pretend those features already work.

---

## 4. TECHNOLOGY STACK

Use:

- React
- TypeScript
- Vite
- Tailwind CSS
- React Router if routing is required
- Lucide React for icons

Keep dependencies minimal.

Do not install large libraries for features that can be implemented simply.

Use reusable functional components and strongly typed props.

Follow a modular architecture.

Do not put the entire application inside App.tsx.

---

## 5. DESIGN DIRECTION

### Core visual requirements

- Minimal modern light theme only.
- White or very light neutral background.
- Clean typography.
- Subtle borders.
- Carefully controlled shadows.
- Clear visual hierarchy.
- Generous but consistent spacing.
- Strong readability.
- Professional SaaS product quality.
- Mobile-first responsive behavior.

The design should feel like a serious, polished product rather than a generic college hackathon template.

### Design reference rules

Use the uploaded reference images to determine:

- Typography scale.
- Layout proportions.
- Navigation treatment.
- Button design.
- Card design.
- Border radius.
- Spacing system.
- Color relationships.
- Icon treatment.
- Visual hierarchy.

Do not introduce random gradients, excessive rounded cards, unnecessary illustrations, glassmorphism, neon colors or decorative animations.

Avoid generic AI-generated SaaS aesthetics.

Do not add elements just to fill empty space.

Every element must have a clear purpose.

### Accessibility

- Maintain readable contrast.
- Use semantic HTML.
- Provide visible focus states.
- Ensure buttons have accessible labels.
- Use sufficiently large touch targets.
- Avoid relying on color alone to communicate state.

---

## 6. HOMEPAGE REQUIREMENTS

Build a complete, polished homepage.

### A. Navigation

Include:

- BHASHINI logo or a clean text-based brand treatment.
- Home.
- How It Works.
- Features.
- About.
- Primary CTA: Start Negotiation.

Navigation should work on desktop and mobile.

Use a mobile navigation menu when appropriate.

### B. Hero section

Communicate the product's main purpose immediately.

Suggested headline:

**Every Language. Every Deal. Understood.**

Suggested supporting text:

"Negotiate confidently across languages. Speak naturally, understand every offer, and reach agreements without language barriers."

Primary CTA:

**Start Negotiation**

Secondary CTA:

**See How It Works**

Include a meaningful product visual or interface preview based on the uploaded references.

Do not use unrelated stock imagery.

The visual should demonstrate the shared-phone negotiation concept or the product interface.

If no suitable visual reference exists, create the preview using actual reusable React components rather than inserting a random decorative image.

### C. How It Works

Show the negotiation process in three simple steps:

1. Choose Languages
   - Buyer and seller select their preferred languages.

2. Speak and Negotiate
   - Both participants take turns speaking.
   - Messages are translated while negotiation terms are tracked.

3. Confirm the Deal
   - Both participants review the final terms and confirm the agreement.

Use a clear visual sequence.

### D. Features section

Introduce these capabilities without claiming they are already implemented:

- Multilingual Communication.
- Voice-First Interaction.
- Smart Negotiation Tracking.
- Deal Summary Generation.
- Mutual Agreement Confirmation.
- Low-Connectivity Support.

These are product capabilities planned for the complete application.

### E. Supported languages

Display the initial language support:

- Hindi
- Marathi
- Bengali
- Tamil
- Telugu
- English

Make it clear that the language system is designed to be extensible.

Do not use fake language flags.

### F. Final CTA

Headline:

**Make Every Negotiation Understandable.**

Supporting text:

"Start a conversation. Bridge the language gap. Reach a clearer agreement."

CTA:

**Start Negotiation**

### G. Footer

Include:

- Brand name.
- Short product description.
- Navigation links.
- Supported languages.
- Project information.

Do not invent social media accounts or external links.

---

## 7. ROUTING AND INTERACTIONS

Set up the following routes:

- `/` : Homepage.
- `/setup` : Temporary negotiation setup placeholder.

The homepage's Start Negotiation buttons should navigate to `/setup`.

The setup page should be a clean placeholder explaining that the negotiation setup experience is being developed.

Do not implement the actual setup workflow in Phase 1.

Navigation links should scroll to their corresponding homepage sections.

All visible buttons must have meaningful behavior.

Do not create decorative buttons that do nothing.

---

## 8. SUGGESTED PROJECT STRUCTURE

Adapt this structure to the existing project instead of blindly replacing it.

```text
src/
├── assets/
├── components/
│   ├── common/
│   ├── layout/
│   └── home/
├── pages/
│   ├── Home.tsx
│   └── SetupPlaceholder.tsx
├── routes/
├── hooks/
├── constants/
├── types/
├── utils/
├── App.tsx
├── main.tsx
└── index.css

assets/
└── ui-references/
```

Keep components small, reusable and readable.

Use TypeScript interfaces or types for component props.

Keep content data separate from presentation wherever reasonable.

---

## 9. CODE QUALITY RULES

- No unnecessary abstractions.
- No giant components.
- No duplicated markup.
- No excessive use of useEffect.
- No hardcoded fake API responses.
- No unused dependencies.
- No console errors.
- No broken routes.
- No placeholder lorem ipsum.
- No unnecessary animations.
- No TypeScript errors.
- No broken mobile layouts.

Use consistent naming conventions.

Keep the implementation easy to extend in later phases.

Do not overwrite existing working project files without inspecting them first.

---

## 10. RESPONSIVENESS

Test the layout at:

- Mobile: 375px.
- Mobile: 430px.
- Tablet: 768px.
- Desktop: 1440px.

Check:

- Navigation behavior.
- Hero layout.
- Text wrapping.
- CTA placement.
- Card stacking.
- Section spacing.
- Horizontal overflow.
- Footer layout.

The homepage must remain usable on smaller devices.

---

## 11. IMPLEMENTATION PROCESS

Follow this order:

1. Inspect project and UI references.
2. Read relevant available design skills, including Impeccable if installed.
3. Summarize the extracted design system.
4. Inspect and prepare the project structure.
5. Configure Tailwind and routing.
6. Create reusable components.
7. Implement the homepage.
8. Implement the setup placeholder.
9. Test responsiveness.
10. Run the application and fix errors.

Do not stop after producing a design plan. Complete the implementation.

Do not start Phase 2 automatically.

---

## 12. MANDATORY SELF-REVIEW AFTER IMPLEMENTATION

After implementation, act as an independent senior reviewer.

Do not assume your implementation is correct simply because you created it.

Inspect the actual files and run the application.

### Visual review

- Does the implementation follow the uploaded references?
- Is the hierarchy clear?
- Is the spacing consistent?
- Does the page look professional?
- Are there generic or unnecessary design elements?
- Is the mobile layout correct?
- Are any sections visually inconsistent?

### Functional review

- Does the application start successfully?
- Does `/` render correctly?
- Does `/setup` render correctly?
- Do Start Negotiation buttons navigate correctly?
- Do navigation links work?
- Does mobile navigation work?
- Are there console errors?

### Code review

- Are components reusable?
- Is TypeScript used correctly?
- Are there unused imports?
- Are there unnecessary dependencies?
- Is the folder structure maintainable?
- Are there accessibility problems?
- Are there obvious performance issues?

### Required final report

Provide a report in this format:

**PHASE 1 COMPLETION REPORT**

1. Features implemented.
2. Files created.
3. Files modified.
4. Design references inspected.
5. Skills used.
6. Dependencies installed.
7. Routes tested.
8. Responsive screen sizes tested.
9. Functional tests passed.
10. Functional tests failed.
11. Known limitations.
12. Remaining issues.
13. Overall completion percentage.

Use actual test results.

Do not claim that a test passed unless you executed it.

Do not claim visual testing unless you actually inspected the rendered application at the relevant screen sizes.

If something fails, fix it and test again.

If something cannot be tested, explicitly mark it as NOT TESTED.

**Phase 1 is complete only when the application starts successfully, the homepage and setup placeholder work, the responsive layout is inspected, and the self-review report is produced.**

Stop after Phase 1. Wait for the next phase instructions.
