# Phase 2 — Training modes & pronunciation

**Phase goal:** make studying varied and active (recall, not just recognition), with audio — the core of what makes Lexilize-like apps effective.

**Regression guard:** scheduler golden test, session tests, and E2E 00–12 must stay green. New modes plug into the existing session engine; **the scheduler is not modified** in this phase.

---

## Step 2.1 — Mode picker + answer→rating mapping

**Tasks**
- Before a session: choose mode (Flashcard, Multiple choice, Write, Listening, Match) — remembers last choice per deck.
- `features/study/modes/rating.ts`: `toRating({ correct, usedHint, timeMs, mode })` → `again | hard | good | easy`
  (e.g. wrong → again; correct with hint or slow → hard; correct → good; correct & fast → easy).
- Common `ModeProps` interface: `{ card, onAnswer(result) }` so every mode is a drop-in component.
- Mode-specific minimums (e.g. Choice needs ≥ 4 cards in deck; Match needs ≥ 4) with a friendly message.

**User can…**
- [ ] Pick a mode before studying; Flashcard still works exactly as before.

**Tests to add**
- `toRating` table-driven tests for every mode.
- Mode picker screen: disabled modes show reason when deck too small.

---

## Step 2.2 — Multiple choice mode

**Tasks**
- Show term, 4 options (1 correct + 3 distractors from same deck, seeded shuffle, no duplicates, prefer same "length class").
- Tap → immediate green/red feedback, show correct answer, auto-advance (or tap to continue).

**User can…**
- [ ] Study a deck in multiple choice; wrong answers are highlighted and the card is asked again later.

**Tests to add**
- `pickDistractors(card, pool, rng)`: never includes correct answer, unique, deterministic with seed, works when pool is small.
- Screen: tapping wrong option reports `correct: false`.

---

## Step 2.2b — Difficult words (added on user request)

**Tasks**
- Multiple choice answers are capped at **Good** (recognition is easier than recall; a fast right answer must not send a new word 4 days away).
- Difficulty badges per card, derived from its review history (all modes): **Medium / Difficult / Very difficult** reached at **2 / 4 / 7** mistakes ("again" answers); a card drops one level after **3 correct answers in a row**.
- SM-2 keeps scheduling normally, but a card with a badge is never scheduled later than its badge's limit: **7 / 3 / 1 days**.
- Settings → "Difficult words": mistakes threshold and max days per badge, and the correct-streak to drop a level (validated; changes apply retroactively since badges are derived from history).
- Session summary lists the words missed in the session: term, mistakes this session, badge, next review.
- Deck screen: badge chip on each card row.

**User can…**
- [ ] Answer a multiple-choice question instantly → the word comes back tomorrow (Good), not in 4 days.
- [ ] Miss a word several times → see it in the summary with its mistakes, badge and next review.
- [ ] See "Difficult" / "Very difficult" chips on cards in the deck.
- [ ] Change the badge thresholds and days in Settings; badges and caps follow.

**Tests to add**
- Pure: difficulty level from a rating history (thresholds, streak exit, re-entry), due-date cap, settings validation; choice ceiling in `toRating`.
- Repository: levels per card from logs; cap applied when saving a review.
- UI: summary missed list, deck badges, Settings editing, cap visible in next review.

---

## Step 2.3 — Write-the-word mode (tolerant checking)

**Tasks**
- Show translation, user types the term.
- `features/study/modes/checkAnswer.ts`: normalize (trim, case, multiple spaces, punctuation, optional accents/diacritics incl. Arabic tashkeel), accept alternatives split by `,` `/` `;`, Levenshtein ≤ 1 for words ≥ 5 chars → "almost" (counts as hard).
- Hint button: reveals next letter (marks `usedHint`).
- Show diff of user answer vs correct when wrong.

**User can…**
- [ ] Type "Apple " for "apple" → accepted.
- [ ] Type "aple" → "Almost!" accepted as hard.
- [ ] Use a hint; see the correct spelling when wrong.

**Tests to add**
- `checkAnswer` exhaustive: case, spaces, accents, Arabic diacritics, alternatives, typo tolerance boundaries, empty input.
- Screen: submit wrong → shows correct answer; hint reveals letters.

---

## Step 2.4 — Reverse direction (translation → term)

**Tasks**
- Deck setting: study direction = forward / reverse / both.
- Enabling reverse creates `reverse` progress rows for existing cards (and for new cards going forward). Each direction is scheduled independently.
- All modes respect direction (which side is the prompt).

**User can…**
- [ ] Enable "both directions" on a deck and get each word asked both ways, scheduled separately.

**Tests to add**
- Repo: enabling reverse backfills progress rows exactly once (idempotent); disabling hides reverse from queues without deleting history.
- Session: queue includes both directions independently.
- Migration test if schema changed (deck `direction` column) — data at previous version survives.

---

## Step 2.5 — Text-to-speech + Listening mode

**Tasks**
- `features/tts/speak.ts` wrapping `expo-speech` with language code from deck (`sourceLang`), rate setting.
- Speaker button on card editor, flashcard (both sides), and list rows.
- Auto-play option in flashcard mode.
- Listening mode: plays the term, user types what they heard (reuses `checkAnswer`), "replay" and "slow" buttons.
- Graceful message if the voice for the language isn't installed on the device.

**User can…**
- [ ] Tap 🔊 and hear the word in the right language.
- [ ] Complete a Listening session.

**Tests to add**
- `speak` calls `Speech.speak` with correct language & rate (mocked).
- Listening screen: replay calls speak again; answer flows through `checkAnswer`.

---

## Step 2.6 — Match pairs game

**Tasks**
- Board of 4–6 pairs (terms column, translations column, shuffled with seed).
- Tap a term then a translation: correct pair disappears; wrong pair flashes red and counts a mistake for both cards.
- Each card's result → rating (mistakes → again/hard; clean → good). Saved when the board is done.
- Timer + small celebration animation at the end.

**User can…**
- [ ] Play a match round and see results reflected in due counts afterwards.

**Tests to add**
- Pure `matchReducer(state, action)`: select, match, mismatch, completion, mistake counting.
- Mapping board results → ratings.
- E2E: `e2e/20-study-modes.yaml` — completes one short session in each mode.

---

## Phase 2 exit criteria
- All 5 modes usable; both directions supported; TTS works.
- Scheduler golden test unchanged and green; E2E 00–20 pass.
