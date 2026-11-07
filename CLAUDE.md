# CLAUDE.md

**WordNest** — vocabulary flashcard app (Expo + React Native + TypeScript), inspired by Lexilize Flashcards.

## Always start here

1. Read [docs/README.md](docs/README.md), then [docs/02-ROADMAP.md](docs/02-ROADMAP.md) → "Current position".
2. Read the current step in `docs/phases/` and the latest entries in [docs/PROGRESS.md](docs/PROGRESS.md).
3. Follow the loop in [docs/04-WORKFLOW.md](docs/04-WORKFLOW.md).

## Non-negotiables

- One roadmap step at a time; don't start the next until the current one meets its Definition of Done and the user validated it on device.
- `npm run verify` (typecheck + lint + tests) must be green before starting and before closing a step.
- Every step adds the tests listed in its phase file. Never delete/weaken existing tests to make things pass; intended behaviour changes are logged in PROGRESS.md.
- Pure logic (scheduler, session, answer checking, CSV, streak, stats) has no React/Expo/DB imports; `now` and RNG are injected.
- DB schema changes = new migration + migration test. Never edit an applied migration.
- All UI strings via `t()` (EN/FR/DE/AR keys must stay in parity); `testID` on interactive elements.
- Styling only via the theme ([docs/05-DESIGN-SYSTEM.md](docs/05-DESIGN-SYSTEM.md)): no color literals outside `src/theme/palette.ts`, no inline styles, no raw font sizes — use semantic tokens, `<Text variant>`, `makeStyles`. New visual need → add a token first.
- No secrets in the app bundle.
- Branding: change the logo in `scripts/generate-brand.js` and run `npm run brand` (never edit the PNGs by hand). The DB file stays `kalimat.db` (renaming it would lose user data).
- After each step: update roadmap status, add a PROGRESS.md entry, commit `feat(step-X.Y): <title>`.

## Expo specifics

See [AGENTS.md](AGENTS.md): Expo SDK 57 — check versioned docs before using Expo APIs, add packages with `npx expo install`, routes live in `src/app/`.

## The user

Communicates in Moroccan Darija; reply in Darija (technical terms in English are fine). Tests the app on a real phone with Expo Go.
