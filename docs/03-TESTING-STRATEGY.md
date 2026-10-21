# 03 — Testing Strategy

Goal: **every step can be built on top of the previous ones without breaking them**, and we find out in seconds (not on the phone a week later) when something regresses.

## The test pyramid we use

| Level | Tool | What | Where | Speed |
|---|---|---|---|---|
| **Unit (pure logic)** | Jest | Scheduler, session queue, answer checking, CSV parse/serialize, streak, stats aggregations, text normalize | `src/**/__tests__/*.test.ts` | ms |
| **Repository / integration** | Jest + in-memory better-sqlite3 + Drizzle | CRUD, queries (due cards, search, stats), migrations, cascade/soft delete | `src/features/*/__tests__/*.repo.test.ts` | ms |
| **Component / screen** | Jest + React Native Testing Library | Screens render, forms validate, buttons trigger the right actions, empty/error states | `src/**/__tests__/*.test.tsx`, `app/**/__tests__` | fast |
| **E2E (user flows)** | Maestro | Real flows on emulator/device: create deck → add card → study → see counts update | `e2e/*.yaml` | slow (run at end of each step) |
| **Static** | `tsc --noEmit`, ESLint | Type errors, unused code, hooks rules | — | fast |

## Commands (defined in Step 0.2)

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm test            # jest (all unit + integration + component)
npm run verify      # typecheck && lint && test   ← THE regression gate
npm run e2e         # maestro test e2e/           ← run at end of each step (needs emulator/device)
```

## Rules

1. **Regression gate:** `npm run verify` must pass **before starting** a step (proves baseline is green) and **before closing** it. If it was red before starting, fix that first — nothing else.
2. **Never delete or weaken an existing test to make a step pass.** If behaviour intentionally changes, update the test *and* note it in [PROGRESS.md](PROGRESS.md) with the reason.
3. **Every step adds tests** listed in its phase file ("Tests to add"). A step is not done without them.
4. **Pure logic gets exhaustive unit tests** (edge cases, boundaries). It's cheap and it's where the bugs that matter live (scheduling, answer checking, streaks).
5. **Time is injected.** Logic takes `now: Date` as a parameter. Tests use fixed dates. No flaky date tests. Jest runs in the **machine's time zone** (`process.env.TZ` set in `jest.setup.ts` is too late to apply), so local-day logic takes an injectable time-zone offset (see `features/streak`).
6. **Randomness is injected.** Shuffling (choice options, match pairs) takes a seeded RNG so tests are deterministic.
7. **Bug fix = test first.** Any bug found by the user gets a failing test that reproduces it, then the fix.
8. **E2E flows accumulate.** Each phase adds flows; all previous flows must still pass at the end of every step.
9. **Migrations are tested:** a test applies all migrations on an empty DB, and (from the 2nd migration on) on a DB seeded with data at the previous version, checking data survives.
10. **Coverage target** (checked, not obsessed over): `src/features/**/{scheduler,session,import-export,streak,stats}` ≥ 90% lines; overall ≥ 70%.

## Library gotchas (RNTL 14 / Expo SDK 57)
- **Tests run through the React Compiler** like the app (`babel.config.js` adds `babel-plugin-react-compiler` when `NODE_ENV=test`). Metro enables it via `app.json → experiments.reactCompiler`; Jest's Babel caller doesn't, so without this tests ran different code than the phone (bug in Step 1.1).
- Never rely on a memo dependency the body doesn't really use (`void x`): the compiler drops it. Make it a real input.
- `render`, `renderHook` **and `fireEvent.*` are async** → always `await` them (un-awaited calls cause "overlapping act()" errors and flaky failures).
- `unmount()` is async too.
- Typed routes: after adding a route file, run `npx expo start` once so `.expo/types/router.d.ts` includes it, otherwise `tsc` rejects `router.push('/new-route')`.
- Call `renderRouter` **once per test** (a second call without unmount leaves a stale navigator: "action PUSH not handled").
- Route-level tests use `renderRouter` from `expo-router/testing-library` with an in-memory route map, and mock `@/db/DatabaseGate` to provide an in-memory DB (see `src/app/__tests__/navigation.test.tsx`).
- `test-renderer` is pinned to **1.2.0** (react-reconciler 0.33 ↔ React 19.2). Bump it together with React.
- Schema drift guard: `src/db/__tests__/migrations.test.ts` fails if `schema.ts` changes without `npm run db:generate`.

## E2E without a device
Maestro needs an emulator/phone with `adb` (setup in `e2e/README.md`). Until one is available:
- `scripts/__tests__/e2e-flows.test.js` (in `npm test`) checks every flow: `appId` present, subflows exist, and **every testID used exists in `src/`** (incl. template IDs like `theme-option-${value}`). Renaming a testID breaks `verify`, not just E2E.
- The user runs the step's "User can…" checklist by hand.
- Flows select by `testID` only, never by visible text (language-independent).

## Shared test utilities (`src/test-utils/`)
- `createTestDb()` → fresh in-memory DB with all migrations applied.
- `createTestDbAtMigration(n)` + `migrateToLatest(db)` → DB at an older schema version, to test that upgrades keep data (see `src/db/__tests__/migrations.test.ts`).
- `seed.ts` → factories: `makeDeck(db)`, `makeCard(db, { deckId })`, `makeProgress(db, { cardId })`, `makeReviewLog(db, { cardId })`, `makeTag(db)`.
- `renderWithProviders(ui, { themePreference, db })` → renders with safe area, database (fresh in-memory by default), i18n (English) and theme.
- `fixedNow` / `seededRng` helpers.
- `appRoutes` → the full route map for `renderRouter` (a test fails if a route file is missing from it).
- `jest.mocks.js` replaces `@/features/onboarding/launch` with `false`, so screen tests on a fresh DB start on Decks instead of the first-launch intro; `src/app/__tests__/onboarding.test.tsx` uses `jest.unmock` for the real one.
- `jest.setup.ts` → Node replacements for native modules without a Jest implementation (expo-crypto `randomUUID`).

## E2E flows (cumulative list — updated as phases complete)

| Flow file | Added in | Covers |
|---|---|---|
| `e2e/00-smoke.yaml` | 0.5 | App launches, all tabs reachable, DB status shown |
| `e2e/01-theme-persists.yaml` | 0.5 | Dark theme survives an app restart |
| `e2e/10-deck-crud.yaml` | 1.1 | Create (from empty state), rename, delete deck (written; needs a device) |
| `e2e/11-card-crud.yaml` (written) | 1.2 | Add (incl. save & add another), edit, delete card |
| `e2e/12-study-flashcard.yaml` (written) | 1.5 | Study session end-to-end, counts update |
| `e2e/20-study-modes.yaml` (written; choice in 2.2) | 2.x | Each training mode completes a session |
| `e2e/30-import-export.yaml` (written) | 3.4 | Import/export screens open (system file picker & share sheet are checked by hand) |
| `e2e/40-streak-goal.yaml` (written) | 4.2 | Goal set to 5, studying 5 cards celebrates and shows a 1-day streak |
| `e2e/41-onboarding.yaml` (written) | 4.5 | Fresh install → intro → starter deck ready; not shown after restart (`subflows/open-app.yaml` skips the intro for every other flow) |
| `e2e/50-sync.yaml` (written, manual-assisted) | 5.2 | Sign in with an email code, create a deck, Sync now; 2nd phone checked by hand |
