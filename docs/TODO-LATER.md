# To do later

Ideas agreed with the user but not started. Move an item into the roadmap when it is picked up.

## 1. German interface

- Add `de` to the app languages, next to EN / FR / AR (`src/i18n/locales/de.json`, keys in parity, language picker, onboarding).
- Needed before the DE → EN marketing videos: German speakers must find the app in German.

## 2. Level of each deck (CEFR: A1, A2, B1, B2, C1, C2)

- A `level` field on decks (optional), not a card tag:
  - new DB migration + migration test;
  - Supabase column + sync mapping;
  - `.wordnest` package field (sharing keeps the level).
- UI: level chips in the deck form, a small badge on the deck card ("A1"), a filter on the deck list.
- Starter decks get a level; the AI deck generator can take a level ("20 A2 words about work").
- Why: users know where to start, and it fits the marketing ("German A1", "English B1").

## Later ideas (after the release and first users)

- **Classes for teachers**: a teacher creates a class (invite code), students join with consent, the teacher assigns decks and sees a progress summary per student (words learned, activity, streak, hardest words). Talk to 3–5 teachers / language centres first. Mind privacy (13+, Play Data safety).
- **Marketing series "Nesty & Wordy"** (TikTok / Reels / Shorts): main series FR → EN, AR → EN (Modern Standard Arabic), DE → EN; sub-series AR → DE. Reusable episode engine in `scripts/video/`, voices with Google Cloud or Azure TTS (key in `.env`). DE → EN needs item 1 first.
- **Landing page**: put the Arabic explainer video on the Arabic page once it is on YouTube.
