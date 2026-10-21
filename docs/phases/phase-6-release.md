# Phase 6 — Polish & release

**Phase goal:** production quality and an installable build.

**Needs from the user:** Expo account (EAS), Google Play developer account (and Apple developer account for iOS), final app name.

**Regression guard:** full suite + all E2E flows on a release build, not only in dev.

---

## Step 6.1 — Full i18n + RTL audit

**Tasks**
- Every screen translated EN/FR/AR (key-parity test already enforces it); plurals; date/number formatting per locale.
- RTL audit in Arabic: layout direction, icons that must flip (arrows), text alignment, mixed-direction text in cards.

**User can…**
- [ ] Use the whole app in Arabic with correct RTL layout.

**Tests to add**
- Snapshot/render tests of key screens in `ar` locale; no hard-coded strings (lint rule or test scanning for raw text in JSX).

---

## Step 6.2 — Accessibility & performance

**Tasks**
- Accessibility labels/roles on all controls, font scaling up to 200%, contrast check.
- Performance: startup time, list scrolling with 10k cards, study screen at 60fps; memoization where profiling shows need.
- Error boundary + crash-safe fallback screen; optional crash reporting (Sentry).

**User can…**
- [ ] Use the app with large font size and TalkBack/VoiceOver.

**Tests to add**
- Accessibility props present on core components (RNTL queries by role/label).
- Perf budget test for the heaviest queries (seeded 10k cards).

---

## Step 6.3 — Branding

**Tasks**
- Final name, icon (adaptive Android icon), splash screen, color palette, store screenshots.

**User can…**
- [ ] See the real icon and splash on the phone.

---

## Step 6.4 — EAS builds

**Tasks**
- `eas.json` profiles: development, preview (APK), production (AAB / iOS).
- Versioning strategy; OTA updates channel (expo-updates) optional.
- Run full Maestro suite against the preview build.

**User can…**
- [ ] Install the APK on an Android phone without Expo Go.

---

## Step 6.5 — Store listing & final regression

**Tasks**
- Privacy policy (data stored locally; what sync/AI send), store description, screenshots.
- Final full regression: `npm run verify` + all E2E on release build + manual walkthrough of **every** "User can…" checklist from Phase 1–5.

**User can…**
- [ ] Download the app from the store (or internal testing track).

---

## Phase 6 exit criteria = project done
See "Definition of done" in [00-GOAL.md](../00-GOAL.md).
