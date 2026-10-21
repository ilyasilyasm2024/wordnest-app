# Phase 1 — MVP: decks, cards, spaced repetition

**Phase goal:** a genuinely usable app. A user can build decks of words and study them daily with spaced repetition using classic flashcards.

**Regression guard for this phase:** all Phase 0 tests + smoke E2E must stay green at every step.

---

## Step 1.1 — Decks CRUD

**Tasks**
- `features/decks/repository.ts`: `listDecks`, `getDeck`, `createDeck`, `updateDeck`, `deleteDeck` (soft delete; also soft-deletes its cards).
- `features/decks/hooks.ts`: React hooks wrapping the repository (re-fetch on change).
- Decks tab: list of decks (name, language pair, card count), empty state, "+" button.
- Create/Edit deck form: name (required), source language, target language (picker with common languages), color.
- Delete with confirmation dialog.
- _Implementation note:_ until Step 1.2 adds the deck detail screen, tapping a deck opens its edit screen (which holds Delete). In 1.2 the row opens the detail screen and Edit moves to its header.
- Validation: name required, max 60 chars; source ≠ target language.

**User can…**
- [ ] See an empty state on first launch.
- [ ] Create a deck "English – Basics" (EN → AR).
- [ ] See it in the list with "0 cards".
- [ ] Rename it, change its color.
- [ ] Delete it after confirming; it disappears.
- [ ] Close and reopen the app → decks are still there.

**Tests to add**
- Repo: create/list/update/delete; deleted decks not listed; card count correct; deleting a deck hides its cards.
- Validation function unit tests.
- Screen: empty state shown; form shows error on empty name; submitting calls create and list updates.
- E2E: `e2e/10-deck-crud.yaml`.

---

## Step 1.2 — Cards CRUD inside a deck

**Tasks**
- `features/cards/repository.ts`: `listCards(deckId)`, `getCard`, `createCard`, `updateCard`, `deleteCard`.
- Creating a card also creates its `card_progress` row for `forward` direction (state `new`, due now).
- Deck detail screen: header (name, languages, counts), cards list (term — translation), "+" button.
- Card editor: term, translation (required), example, notes (optional). "Save & add another" for fast entry.
- Duplicate warning if the same term already exists in the deck (non-blocking).

**User can…**
- [ ] Open a deck and add 10 words quickly with "Save & add another".
- [ ] Edit a word, delete a word.
- [ ] See the deck's card count update on the Decks tab.

**Tests to add**
- Repo: CRUD; creating a card creates a `new` forward progress row; deleting a card hides it from lists and from study queries.
- Duplicate detection (case/whitespace-insensitive) unit test.
- Screen: required field errors; "save & add another" clears form and keeps deck.
- E2E: `e2e/11-card-crud.yaml`.

---

## Step 1.3 — SM-2 scheduler (pure)

**Tasks**
- `features/study/scheduler/sm2.ts`:
  `schedule(progress, rating: 'again'|'hard'|'good'|'easy', now: Date) → { progress, log }`
  - New/learning steps: again → 1 min, good → 10 min, then graduate to 1 day; easy → 4 days.
  - Review: interval × ease (hard ×1.2, easy bonus ×1.3), ease adjust (again −0.20, hard −0.15, easy +0.15), ease floor 1.3.
  - Lapse (again in review): lapses+1, state → relearning, interval reset.
  - Optional ±5% fuzz on intervals > 2 days using injected RNG.
- `previewIntervals(progress, now)` → what each button would schedule (for button labels "1m / 10m / 1d / 4d").
- Card status helper: new / learning / mastered.

**User can…**
- Nothing visible yet (pure logic) — validated by tests.

**Tests to add** (exhaustive, ≥ 95% coverage)
- Each rating from each state (new, learning, review, relearning).
- Ease never < 1.3; intervals monotonic for repeated "good".
- Lapse behaviour; repetitions counter; dueAt = now + interval.
- Fuzz is deterministic with a seeded RNG and stays within ±5%.
- `previewIntervals` matches `schedule` results.
- Table-driven test of a 10-review history producing known intervals (golden test — protects against accidental algorithm changes).

---

## Step 1.4 — Study session engine (pure queue)

**Tasks**
- `features/study/session/`:
  - `buildQueue(dueProgress[], newProgress[], limits, now, rng)` → ordered queue (due reviews first, then new cards up to `newCardsPerDay` minus already introduced today).
  - `answer(session, rating, now)` → updated session; cards rated "again" are re-inserted later in the same session (after N cards).
  - Session summary: counts per rating, duration.
- Repository queries: `getDueProgress(deckId | all, now)`, `getNewProgress(deckId, limit)`, `newCardsIntroducedToday(deckId, now)`, `saveReview(progressUpdate, log)` in one transaction.

**User can…**
- Nothing visible yet — validated by tests.

**Tests to add**
- Queue ordering and limits; new-card daily limit respects already-studied-today.
- "Again" card reappears later in the session, session ends when queue is empty.
- Repo: due query returns only `dueAt <= now`, excludes deleted cards/decks; `saveReview` is atomic (progress + log written together).

---

## Step 1.5 — Flashcard study screen

**Tasks**
- `deck/[deckId]/study.tsx`: shows front (term) → tap/“Show answer” → flip animation → back (translation, example).
- 4 rating buttons with interval previews (from `previewIntervals`).
- Progress bar (cards left), exit button (progress saved per answer).
- End-of-session summary screen (reviewed, accuracy, time) + "Back to deck".
- "Study" button on deck detail (disabled with message when nothing is due).

**User can…**
- [ ] Open a deck with new cards, tap Study, flip a card, rate it.
- [ ] See button labels like "1m · 10m · 1d · 4d".
- [ ] Rate "Again" and see the card come back later in the session.
- [ ] Finish and see the summary.
- [ ] Leave mid-session, come back: already-rated cards are not asked again.

**Tests to add**
- Screen: shows term, hides translation until flip; pressing a rating calls `saveReview` with correct rating; summary appears when queue empty.
- E2E: `e2e/12-study-flashcard.yaml` (create deck, add 3 cards, study all with Good, summary shows 3).

---

## Step 1.6 — Due counts on Home & Review tab

**Tasks**
- Decks list shows per-deck badges: **new** / **due** counts.
- Review tab: total due across all decks + "Study all due" button (cross-deck session).
- Counts refresh when returning to the screen (focus) and after a session.

**User can…**
- [ ] See badges change after studying.
- [ ] Use "Study all due" from the Review tab.
- [ ] See "All done for today 🎉" when nothing is due.

**Tests to add**
- Repo: counts per deck correct with mixed states and dates.
- Screen: badges render counts; Review tab empty state.
- Extend `12-study-flashcard.yaml`: badge decreases after study.

---

## Phase 1 exit criteria
- A user can use the app daily for real vocabulary learning.
- Scheduler & session have ≥ 90% coverage; all E2E flows 00–12 pass.
