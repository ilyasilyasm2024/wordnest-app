# Phase 0 — Foundation

**Phase goal:** an empty-but-solid app: it runs on the phone, has navigation, theme, i18n, a database with migrations, and a full test setup (unit + DB + component + E2E). Everything later is built on this, so it must be clean.

---

## Step 0.1 — Expo + TypeScript project init

**Tasks**
- Create Expo app with TypeScript template + Expo Router (in the repo root).
- Enable `strict: true` in `tsconfig.json`, add path alias `@/` → `src/`.
- Set app name/slug/scheme in `app.json` (working name "Kalimat").
- Remove template demo screens.

**User can…**
- [ ] Run `npx expo start`, scan the QR code with Expo Go, and see a placeholder home screen.

**Tests to add**
- None yet (test tooling arrives in 0.2). `npx tsc --noEmit` passes.

**Done when:** app opens on the phone, typecheck passes.

---

## Step 0.2 — Tooling: ESLint, Prettier, Jest, RNTL, `verify`, git

**Tasks**
- ESLint (expo config + TypeScript + react-hooks) and Prettier.
- Jest with `jest-expo` preset, `@testing-library/react-native`, `@testing-library/jest-native` matchers.
- npm scripts: `typecheck`, `lint`, `test`, `test:watch`, `verify`, `e2e` (placeholder).
- `git init`, `.gitignore`, first commit.
- `src/test-utils/` skeleton with `fixedNow` and `seededRng` helpers.

**User can…**
- [ ] Run `npm run verify` and see it pass.

**Tests to add**
- `src/lib/__tests__/sanity.test.ts` (trivial, proves Jest runs).
- `src/test-utils/__tests__/seededRng.test.ts` (same seed → same sequence).
- A component test rendering the placeholder home screen (proves RNTL works).

**Done when:** `npm run verify` green, first git commit exists.

---

## Step 0.3 — App shell: tabs, theme, i18n, UI kit basics

**Tasks**
- Bottom tabs: **Decks**, **Review**, **Stats**, **Settings** (placeholder content each).
- `src/theme/` **design system** exactly as in [05-DESIGN-SYSTEM.md](../05-DESIGN-SYSTEM.md): `palette.ts` (only place with raw colors), semantic tokens, `light` + `dark` themes, typography variants, spacing/radius/shadow tokens, `ThemeProvider`, `useTheme`, `makeStyles`. Follows system theme.
- ESLint: `react-native/no-color-literals`, `react-native/no-inline-styles`; script `check:colors` (no hex/rgb outside `src/theme/`) added to `verify`.
- `src/i18n/`: i18next + expo-localization; `en.json`, `fr.json`, `ar.json` (tab labels + common words). RTL handling wired (`I18nManager`).
- `src/components/`: `Screen`, `Text` (`variant` + `color` props), `Button` (variants), `TextField`, `Card`, `Chip`, `EmptyState`, `IconButton`, `Divider`, `Spacer` — styled **only** through theme tokens, with `testID` prop.
- (Dev-only) "Theme preview" screen under Settings showing all colors, text variants and components — to check any palette change at a glance.
- `renderWithProviders()` in test-utils.

**User can…**
- [ ] Switch between the 4 tabs.
- [ ] Change the phone to dark mode → app turns dark.
- [ ] Change phone language to French → tab labels in French.
- [ ] Open the dev "Theme preview" screen and see all colors / text styles / components.
- [ ] (Demo) We change `primary` in one file → every button/highlight in the app changes color.

**Tests to add**
- Each tab screen renders its title (via `t()` key).
- `Button` calls `onPress`, shows disabled state.
- Theme hook returns dark tokens when color scheme is dark (mocked).
- Every registered theme defines all tokens (runtime check).
- WCAG contrast ≥ 4.5 for text/background and every `onX`/`X` pair, in light and dark.
- `Text`/`Button` render colors from the active theme; swapping the provider theme changes them.
- `check:colors` fails on a fixture file containing a hex color outside `src/theme/`.
- i18n: every key in `en.json` exists in `fr.json` and `ar.json` (prevents missing translations forever).

**Done when:** verify green, user checked the 3 items on the phone.

---

## Step 0.4 — Database: Drizzle schema, migrations, test DB

**Tasks**
- Install expo-sqlite, drizzle-orm, drizzle-kit; dev: better-sqlite3.
- `src/db/schema.ts` with the full v1 model from [01-ARCHITECTURE.md](../01-ARCHITECTURE.md) (decks, cards, card_progress, review_logs, tags, card_tags, settings).
- Generate first migration; run migrations on app start (`useMigrations`), show a loading/error state.
- `DbProvider` context exposing `db`.
- `createTestDb()` in test-utils (in-memory better-sqlite3 + same migrations).
- Factories in `src/test-utils/seed.ts`.
- `src/lib/id.ts` (UUID) and `src/lib/time.ts` (now provider).
- `features/settings/` repository (typed keys + defaults) on the `settings` table; **persist the theme preference** chosen in Settings (added after user feedback in 0.3) and load it on startup without a light/dark flash.

**User can…**
- [ ] Open the app with no crash; (dev-only) a debug line on Settings shows "DB ready, schema v1".
- [ ] Choose Dark in Settings, close the app completely, reopen → still Dark.

**Tests to add**
- Migration test: all migrations apply on an empty DB; all expected tables exist.
- Insert/select round-trip for each table via factories.
- Foreign keys: inserting a card with a missing deck fails.
- Settings repo: default when missing, set/get round-trip, invalid stored value falls back to default.
- Theme preference: provider starts with the stored value; changing it writes to the repo.

**Done when:** verify green, app boots with DB on the phone.

---

## Step 0.5 — E2E harness: Maestro + smoke flow

**Tasks**
- Document Maestro install in `e2e/README.md` (Android emulator or USB device; dev build or Expo Go).
- `e2e/00-smoke.yaml`: launch app, tap each tab, assert each tab title visible.
- `npm run e2e` → `maestro test e2e/`.

**User can…**
- [ ] (Optional, if emulator available) run `npm run e2e` and see the smoke flow pass.

**Tests to add**
- `e2e/00-smoke.yaml`.

**Done when:** smoke flow passes (or is documented as manual if no emulator is available), verify green.

---

## Phase 0 exit criteria
- App runs on phone with tabs, theme, i18n, DB.
- `npm run verify` green; smoke E2E exists.
- Roadmap and PROGRESS updated; git history has one commit per step.
