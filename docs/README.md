# Project Docs — Index

This folder is the single source of truth for **what** we are building, **in what order**, and **how we make sure nothing breaks** along the way.

Read in this order:

| # | File | What it answers |
|---|------|-----------------|
| 1 | [00-GOAL.md](00-GOAL.md) | What is the app? Who is it for? What does "done" mean? |
| 2 | [01-ARCHITECTURE.md](01-ARCHITECTURE.md) | Tech stack, folder structure, data model, key design decisions |
| 3 | [02-ROADMAP.md](02-ROADMAP.md) | All phases and steps at a glance + live status tracker |
| 4 | [03-TESTING-STRATEGY.md](03-TESTING-STRATEGY.md) | Test types, tools, what must be tested, regression gate |
| 5 | [04-WORKFLOW.md](04-WORKFLOW.md) | The exact loop to follow for every step (rules to never break previous work) |
| 5b | [05-DESIGN-SYSTEM.md](05-DESIGN-SYSTEM.md) | Global theme: colors, text styles, spacing — change the look from one place |
| 6 | [phases/](phases/) | One file per phase: tasks, user acceptance criteria, tests, definition of done |
| 6b | [RELEASE.md](RELEASE.md) | How to build the APK / AAB with EAS and publish on Google Play |
| 7 | [PROGRESS.md](PROGRESS.md) | Log of what was done, when, and any decisions/changes to the plan |

## Golden rules (short version)

1. **One step at a time.** Never start step N+1 until step N passes its Definition of Done.
2. **`npm run verify` must be green** (typecheck + lint + all tests) before and after every step.
3. **Every step adds tests** for what it introduces. Old tests are never deleted to make things pass.
4. **The user validates each step on a real phone** (Expo Go) using the step's acceptance checklist.
5. **Update [02-ROADMAP.md](02-ROADMAP.md) and [PROGRESS.md](PROGRESS.md)** at the end of each step.
6. **Commit after each green step** so we can always roll back.
