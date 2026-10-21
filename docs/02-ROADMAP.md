# 02 — Roadmap & Status

Legend: ⬜ not started · 🟨 in progress · ✅ done (verify green + user validated on device)

Each step links to its detailed section in the phase file. **Never start a step while the previous one is not ✅.**

## Phase 0 — Foundation → [phases/phase-0-foundation.md](phases/phase-0-foundation.md)
| Step | Title | Status |
|---|---|---|
| 0.1 | Expo + TypeScript project init | ✅ |
| 0.2 | Tooling: ESLint, Prettier, Jest, RNTL, `verify` script, git | ✅ |
| 0.3 | App shell: tabs, theme (light/dark), i18n, UI kit basics | ✅ |
| 0.4 | Database: Drizzle schema, migrations, in-memory test DB (+ persist theme choice) | ✅ |
| 0.5 | E2E harness: Maestro + first smoke flow | ✅ (flows ready; run needs a device — see e2e/README.md) |

## Phase 1 — MVP: decks, cards, spaced repetition → [phases/phase-1-mvp.md](phases/phase-1-mvp.md)
| Step | Title | Status |
|---|---|---|
| 1.1 | Decks CRUD | ✅ |
| 1.2 | Cards CRUD inside a deck | ✅ |
| 1.3 | SM-2 scheduler (pure) | ✅ |
| 1.4 | Study session engine (pure queue) | ✅ |
| 1.5 | Flashcard study screen (flip + rate) | ✅ |
| 1.6 | Due counts on Home & Review tab | ✅ |

## Phase 2 — Training modes & pronunciation → [phases/phase-2-training-modes.md](phases/phase-2-training-modes.md)
| Step | Title | Status |
|---|---|---|
| 2.1 | Mode picker + answer→rating mapping | ✅ |
| 2.2 | Multiple choice mode | ✅ |
| 2.2b | Difficult words: badges, review caps, mistakes summary (user request) | ✅ |
| 2.3 | Write-the-word mode (tolerant checking) | ✅ |
| 2.4 | Reverse direction (translation → term) | ✅ |
| 2.5 | Text-to-speech + Listening mode | ✅ |
| 2.6 | Match pairs game | ✅ |

## Phase 3 — Rich content & organization → [phases/phase-3-content.md](phases/phase-3-content.md)
| Step | Title | Status |
|---|---|---|
| 3.1 | Rich card fields + image | ✅ |
| 3.2 | Tags | ✅ |
| 3.3 | Search, filter, sort | ✅ |
| 3.4 | CSV import / export | ✅ |
| 3.5 | Starter decks | ✅ |
| 3.6 | Bulk actions (move, delete, reset progress) | ✅ |

## Phase 4 — Motivation & insights → [phases/phase-4-motivation.md](phases/phase-4-motivation.md)
| Step | Title | Status |
|---|---|---|
| 4.1 | Settings screen (daily goal, new cards/day, theme, language, TTS) | ✅ |
| 4.2 | Daily goal & streak | ✅ |
| 4.3 | Statistics screen | ✅ |
| 4.4 | Reminder notifications | ✅ |
| 4.5 | Onboarding (first launch) | ✅ |

## Phase 5 — Cloud & AI → [phases/phase-5-cloud-ai.md](phases/phase-5-cloud-ai.md)
| Step | Title | Status |
|---|---|---|
| 5.1 | Supabase project + auth (optional sign-in) | ✅ (code + tests; live check needs the Supabase project) |
| 5.2 | Two-way sync (offline-first, last-write-wins) | ✅ (code + tests; two-phone check needs the Supabase project) |
| 5.3 | AI assist: examples & translations (Edge Function) | ✅ (code + tests; needs deploy + API key) |
| 5.4 | Share a deck via link / file | ✅ (file works now; link needs the Supabase project) |

## Phase 6 — Polish & release → [phases/phase-6-release.md](phases/phase-6-release.md)
| Step | Title | Status |
|---|---|---|
| 6.1 | Full i18n (EN/FR/AR) + RTL audit | ⬜ |
| 6.2 | Accessibility & performance pass | ⬜ |
| 6.3 | Icon, splash, app name, branding | 🟨 name + logo + icons + splash done early (user request); store screenshots later |
| 6.4 | EAS builds (APK + store) | 🟨 first production AAB built (1.0.0 / vc 6); Play internal testing in progress |
| 6.5 | Store listing & final regression | ⬜ |

## Current position
**Current step: Phase 5 device check + Supabase setup** (5.1–5.4 built; cloud parts need the project from docs/CLOUD.md; next: 6.1)
