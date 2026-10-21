# Phase 3 — Rich content & organization

**Phase goal:** cards are richer and large collections stay manageable: images, tags, search, CSV import/export, ready-made decks, bulk actions.

**Regression guard:** all previous tests + E2E 00–20. Schema changes only through new migrations with data-preservation tests.

---

## Step 3.1 — Rich card fields + image

**Tasks**
- Card editor: transcription, example sentence (with its translation), notes, image (camera or gallery).
- Images copied into app document directory (`expo-file-system`), resized/compressed; deleted when card is deleted.
- Flashcard back side + other modes' feedback screens show image/example/transcription when present.

**User can…**
- [ ] Add a photo and an example to a card and see them while studying.
- [ ] Delete the card → no orphan image left (verified via debug info).

**Tests to add**
- Image service: copy/delete called correctly (mocked file system); orphan cleanup function.
- Editor screen: optional fields saved; image picker cancel does nothing.
- Migration test if new columns added.

---

## Step 3.2 — Tags

**Tasks**
- Tag CRUD (name, color); assign multiple tags to a card from the editor (chip input with autocomplete).
- Tags shown as chips on card rows.
- Study session option: "only cards with tag X".

**User can…**
- [ ] Tag words ("verbs", "food"), study only "verbs".

**Tests to add**
- Repo: tag uniqueness (case-insensitive), assign/unassign, deleting a tag removes links not cards.
- Session filtered by tag returns only matching cards.

---

## Step 3.3 — Search, filter, sort

**Tasks**
- Search bar in deck detail (term, translation, example, notes; accent/case-insensitive, reuse normalize).
- Global search across decks (from Decks tab).
- Filters: status (new / learning / mastered), tag. Sort: A–Z, newest, due date, hardest (lowest ease).
- Debounced input; list virtualized (FlashList) for 5,000+ cards.

**User can…**
- [ ] Find a word instantly in a deck of hundreds.
- [ ] Filter "mastered" words.

**Tests to add**
- Repo search: matches across fields, accent-insensitive, excludes deleted; status filter boundaries (interval 20 vs 21).
- Performance test: query on 5,000 seeded cards under a time budget (in-memory DB).

---

## Step 3.4 — CSV import / export

**Tasks**
- `features/import-export/csv.ts` (pure): parse with papaparse; auto-detect delimiter (`,` `;` tab); header mapping UI (which column = term / translation / example / notes / tags); UTF-8 incl. Arabic; BOM handling.
- Import preview: first 10 rows, count, duplicates detected (skip / keep), errors per row.
- Import into new or existing deck (transaction; all-or-nothing).
- Export deck → CSV (with header) → share sheet (`expo-sharing`). Optional: include progress columns.

**User can…**
- [ ] Import a CSV exported from Excel/Google Sheets (incl. Arabic text) and see the cards.
- [ ] Export a deck and open it in a spreadsheet app.

**Tests to add**
- Parser: delimiters, quotes/newlines in fields, BOM, empty lines, missing required columns, Arabic text.
- Round-trip: export → import produces identical cards.
- Repo: import is atomic (failure mid-way leaves DB unchanged); duplicate handling modes.
- E2E: `e2e/30-import-export.yaml` (import a fixture CSV).

---

## Step 3.5 — Starter decks

**Tasks**
- `assets/starter-decks/`: a few original decks (e.g. EN–AR 100 common words, EN–FR basics, travel phrases) as JSON/CSV — **our own content**.
- "Add starter deck" screen with preview; imports via the same import pipeline.

**User can…**
- [ ] Add "100 common English words" in one tap and start studying.

**Tests to add**
- Every starter file is valid (parses, no empty fields, no duplicate terms, language codes valid).
- Adding a starter deck twice creates a second copy or warns (decided behaviour tested).

---

## Step 3.6 — Bulk actions

**Tasks**
- Multi-select mode in deck detail (long-press): move to another deck, add tag, delete, reset progress.
- Undo snackbar for delete (soft delete makes this easy).

**User can…**
- [ ] Select 20 cards and move them to another deck; delete and undo.

**Tests to add**
- Repo: bulk move keeps progress; bulk reset sets state new + clears interval but keeps review logs; undo restores.

---

## Phase 3 exit criteria
- Rich cards, tags, fast search on large decks, reliable CSV round-trip, starter decks.
- E2E 00–30 pass.
