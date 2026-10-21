# 00 — Goal

## One-line pitch
A mobile vocabulary-learning app (iOS + Android) where users build their own word decks for any language pair and memorize them efficiently with spaced repetition and multiple training games — inspired by Lexilize Flashcards, with our own name, design and content.

> App name: **WordNest** (chosen by the user, 2026-10-14). The logo and all icons/splash images are generated from `scripts/generate-brand.js` (`npm run brand`).

## Target users
- Students and adults learning a foreign language (first focus: English / French ↔ Arabic).
- People who want to memorize vocabulary from their own sources (books, classes, work), not only pre-made courses.

## Core problems we solve
1. Users forget words they learned → **spaced repetition** shows each word right before it's forgotten.
2. Plain flashcards get boring → **several training modes** (choice, writing, listening, matching).
3. Entering words is tedious → **fast card creation, CSV import, AI-assisted examples/translations**.
4. Motivation drops → **daily goals, streaks, reminders, statistics**.

## Scope — the "complete app" (end of Phase 6)
A user must be able to:
- Create, edit, delete and organize **decks** for any language pair.
- Create **rich cards**: term, translation, transcription, example sentence, notes, image, tags.
- **Study** due cards with an SM-2 based scheduler, in both directions (term→translation, translation→term).
- Use **training modes**: Flashcard, Multiple choice, Write the word, Listening, Match pairs.
- Hear **pronunciation** (text-to-speech) for any card.
- **Search & filter** cards by text, tag, status (new / learning / mastered).
- **Import / export** decks as CSV.
- Start from **pre-made starter decks**.
- Set a **daily goal**, keep a **streak**, get **reminder notifications**.
- See **statistics**: words learned, accuracy, reviews per day, upcoming review forecast.
- Use the app **fully offline**.
- (Optional account) **Sign in and sync** decks across devices.
- (Optional) Use **AI** to generate example sentences / translations.
- Use the UI in **English, French or Arabic (RTL)**, in light or dark mode.
- Install it from a real **build** (APK / store build via EAS).

## Out of scope (for now)
- Social feed, leaderboards, paid subscriptions/payments.
- Web or desktop versions.
- Copying Lexilize's name, logo, artwork or proprietary content.

## Definition of "done" for the whole project
- All phases in [02-ROADMAP.md](02-ROADMAP.md) are ✅.
- `npm run verify` is green, E2E flows in `e2e/` pass.
- A production build installs and runs on a physical Android device (and iOS if available).
- Every acceptance criterion in every phase file has been checked by the user on a real device.
