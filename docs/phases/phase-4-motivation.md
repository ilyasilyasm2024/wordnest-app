# Phase 4 — Motivation & insights

**Phase goal:** keep users coming back daily — goals, streaks, reminders, visible progress — and give them control over app behaviour.

**Regression guard:** all previous tests + E2E 00–30.

---

## Step 4.1 — Settings screen

**Tasks**
- Settings repository already exists (Step 0.4); extend it with new keys.
- Settings: daily goal (cards/day), default new cards per day, UI language (system/EN/FR/AR), TTS rate & auto-play, about/version.
- Changing language/theme applies immediately (RTL change may require reload — handle with prompt).

**User can…**
- [ ] Change theme, language, goal; settings persist after restart.

**Tests to add**
- Settings repo: defaults when missing, typed get/set, invalid stored JSON falls back to default.
- Screen: toggles update store.

---

## Step 4.2 — Daily goal & streak

**Tasks**
- `features/streak/` (pure): from review logs (by **local** day) compute: reviews today, goal met?, current streak, longest streak. A day counts if goal met (or ≥1 review — decide & document). Timezone/DST safe.
- Home header widget: progress ring "12 / 20 today" + 🔥 streak.
- Celebration when goal reached.

**User can…**
- [ ] See today's progress and streak; complete the goal and see the streak increase.

**Tests to add**
- Streak calc: consecutive days, gap breaks streak, today not yet done doesn't break yesterday's streak, DST transitions, timezone change, longest streak.
- E2E: `e2e/40-streak-goal.yaml` (set goal = 3, study 3 cards → goal met).

---

## Step 4.3 — Statistics screen

**Tasks**
- `features/stats/` pure aggregations + repo queries:
  - Totals: cards, new / learning / mastered.
  - Reviews per day (last 30 days) bar chart; activity heatmap (last ~3 months).
  - Accuracy % (good+easy / total) per day and per deck.
  - Forecast: reviews due per day for the next 14 days.
  - Hardest words (most lapses).
- Filter by deck / all.

**User can…**
- [ ] See charts that match what they studied.

**Tests to add**
- Aggregation functions with fixed datasets (golden outputs).
- Forecast correctness vs seeded progress.
- Screen renders with empty data (new user) without crashing.

---

## Step 4.4 — Reminder notifications

**Tasks**
- Permission request at a sensible moment (not on first launch).
- Daily reminder at user-chosen time; text includes due count ("15 words waiting"); skip if goal already met today.
- Reschedule on settings change / after sessions.

**User can…**
- [ ] Set a reminder time and receive a notification.

**Tests to add**
- Scheduling logic (pure): next trigger time, skip-if-done, message text — with mocked `expo-notifications`.

---

## Step 4.5 — Onboarding

**Tasks**
- First launch: 3 short screens (what it is, how spaced repetition works, choose languages & daily goal) → offer a starter deck.
- Never shown again (setting flag); can replay from Settings.

**User can…**
- [ ] Fresh install → onboarding → lands on Decks with a starter deck ready.

**Tests to add**
- Flag logic; onboarding completion writes settings & optionally imports starter deck.
- Update `00-smoke.yaml` to skip/complete onboarding.

---

## Phase 4 exit criteria
- Goals, streaks, stats, reminders, onboarding working; E2E 00–40 pass.
