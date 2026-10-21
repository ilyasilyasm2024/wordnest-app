# 04 — Workflow (the loop for every step)

Follow this exactly for **every** step in [02-ROADMAP.md](02-ROADMAP.md).

## Before starting a step
1. Read [02-ROADMAP.md](02-ROADMAP.md) → find the **next ⬜ step**. Confirm all previous steps are ✅.
2. Read that step's section in its phase file (tasks, acceptance criteria, tests to add).
3. Read the last entries of [PROGRESS.md](PROGRESS.md) for context/decisions.
4. Run `npm run verify` → must be **green**. If red: stop, fix, log it in PROGRESS.md.
5. Mark the step 🟨 in the roadmap.

## While doing the step
6. Write tests for the new pure logic **first** (or alongside), then the implementation.
7. Keep changes scoped to the step. If something outside the step needs changing, note why in PROGRESS.md.
8. Add `testID`s to new interactive elements; route all strings through `t()`.
9. If the DB schema changes → generate a **new** migration (never edit old ones) + extend the migration test.
10. Run `npm test` often.

## Closing a step (Definition of Done — all must be true)
- [ ] All tasks of the step are done.
- [ ] All "Tests to add" exist and pass.
- [ ] `npm run verify` is green (all old + new tests).
- [ ] `npm run e2e` passes (all flows, not only new ones) — when an emulator/device is available; otherwise the user runs the manual checklist.
- [ ] **User checked the acceptance criteria on a real phone** (Expo Go) and said OK.
- [ ] Roadmap updated to ✅, "Current position" moved to the next step.
- [ ] PROGRESS.md entry added (what was done, decisions, known issues).
- [ ] Git commit: `feat(step-X.Y): <title>`.

## If something breaks
- A previous test fails → the new change caused a regression. **Fix the code, not the test** (unless the behaviour change is intended and documented).
- User reports a bug on device → write a failing test reproducing it → fix → verify green → log it.
- Plan needs to change (new idea, better approach) → update the phase file + roadmap first, log the reason in PROGRESS.md, then continue.

## How the user tests on a phone
1. Install **Expo Go** (Play Store / App Store).
2. On the PC: `npx expo start`.
3. Scan the QR code with Expo Go (phone and PC on the same Wi-Fi; otherwise `npx expo start --tunnel`).
4. Go through the step's **"User can…"** checklist and report anything that doesn't work.
