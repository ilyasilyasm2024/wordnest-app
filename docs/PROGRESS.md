# Progress Log

Newest entries at the top. One entry per step (or per significant decision / bug fix).

Template:
```
## YYYY-MM-DD — Step X.Y: <title> — ✅/🟨
- Done: …
- Tests added: …
- Decisions / deviations from plan: …
- Known issues / follow-ups: …
```

## 2026-11-08 — Word notifications: "Maximum limit of concurrent alarms 500 reached" — 🟨 (needs a build)
- Found while taking store screenshots on the emulator (1.3.3). Turning word notifications on, then choosing two decks and "every 30 min" quickly, showed "Impossible d'activer les notifications — Error: Failed to schedule the notification. Maximum limit of concurrent alarms 500 reached".
- Cause 1: syncs could overlap.
  - Scheduling up to 400 notifications one by one takes seconds.
  - A settings change during that time (or the background refill) started a second sync.
  - Each sync cancelled everything and then scheduled its full plan, so their alarms added up past Android's 500 per app.
- Cause 2: `lastScheduled` was saved before scheduling. After a failure, the next sync saw an "identical plan" and did nothing, so the notifications stayed broken until the plan changed.
- Fix (`src/features/reminders/hooks.ts`):
  - `syncReminders` runs one sync at a time;
  - calls made while one runs share a single follow-up sync, which reads the latest settings;
  - the plan is remembered only after it was scheduled.
- Tests (`sync.test.ts`): a setting changed mid-sync never gives more alarms at once than one plan, and a failed scheduling is tried again. Both fail on the old code.

## 2026-11-08 — AI deck: words came out in the translation language — 🟨 (needs a build + Supabase function deploy)
- Found while taking store screenshots on the emulator (1.3.3, own Gemini key, model `gemini-3.1-flash-lite`).
- With "I learn English → French", topic "kitchen" and 10 words, the AI gave "le four → le four": both fields in French.
- Reproduced outside the app with the same prompt and the 207 words to avoid. It happens with 10 words; with 5 it was right.
- Cause: the prompt said which language to list words in, but not which JSON field is in which language. Together with the French article rule, the small model wrote French everywhere.
- Fix (`supabase/functions/ai-assist/logic.ts`): the deck prompt now says the topic may be in any language, and that `"term"` and `"example"` are in the learnt language and `"translation"` in the other one, never swapped.
- Checked against Gemini with the same request: 2 out of 2 runs gave "the oven → le four".
- Signed-in users (server AI) only get the fix after `supabase functions deploy ai-assist`. Own-key users get it with the next build.
- Test: `logic.test.ts` checks that the prompt names the language of each field.

## 2026-11-07 — 1.3.3 checked on the emulator — 🟨 (waiting for on-device test)
- Build 1.3.3, versionCode 15: https://expo.dev/artifacts/eas/aMPtZrJLBpIyXWUo8SNEGNIYOwe3AgneM0_mvLSGZkU.aab
- Installed as an update over 1.3.2 on the Android 37 emulator.
- No crash, and no FATAL in logcat. Decks, streak and progress were kept.
- Channels: `reminders-popup` is created HIGH (`mOriginalImp=4`), and the old `reminders` is deleted (`mDeleted=true`).
- With the app in the background, the test notification drops down over the home screen. SystemUI logs `onHeadsUpPinnedModeChanged` for about 5.7 s, and a screen recording shows the banner.
- A notification that arrives while the app is open is posted SILENT on purpose: the handler has `shouldPlaySound: false`. It does not pop up.
- German:
  - the Deutsch chip switches the app with no restart, and the choice is kept after the emulator restarts;
  - decks, review, stats, starter decks, word notifications and the flashcard screens show no text cut off;
  - names of decks added earlier stay in their old language, because deck names are stored.
- Screenshots and the video: `~/Desktop/wordnest-1.3.3-screenshots/`.

## 2026-11-07 — German app interface (Deutsch) — 🟨 (waiting for on-device test in the next build)
- User request: add German to the app's interface languages before the next build, so German speakers can use the app.
- New locale `src/i18n/locales/de.json`. It has every key of `en.json` and uses informal "du", like most learning apps. German plural forms are `_one` and `_other`.
- `de` added to `SUPPORTED_LANGUAGES`, so:
  - a phone set to German (de-DE, de-AT, de-CH…) opens WordNest in German;
  - Settings → Appearance → Language has a new **Deutsch** chip (`language-option-de`);
  - the chip is labelled "Deutsch" in every locale.
- German is left-to-right, so switching to it never asks for a restart.
- Starter decks: topic names in German. They come from the studio's `topics.csv`, and `scripts/build-starter-decks.js` now writes `topic.de`. Language names are in German too, e.g. "Englisch A1 · Essen & Trinken". `allStarterTitles` also knows the German names, so a deck added in German still shows as "already added".
- AI deck screen: with the German interface, translations default to German.
- Store listings (EN/FR/DE/AR): the "Interface in …" line now names German. The note in listing-de.md is removed. CLAUDE.md: parity is EN/FR/DE/AR.
- Intended test changes:
  - `language.test.ts` and the settings fallback test used "de" as an unsupported language. They use "es" now.
  - `decks.test.ts`: `localized(…, 'de')` returns German, and `allStarterTitles` has four names.
- New tests:
  - the parity test covers `de`;
  - `de-DE` and `de_AT` resolve to `de`;
  - German is not RTL;
  - Settings switches to German without a restart;
  - every starter deck has a German topic name.

## 2026-11-07 — Notifications pop up on top of the screen (heads-up), like a chat message — 🟨 (needs a store build; not built yet)
- User report (video on the phone, 1.3.2): word notifications arrive on time, but only as an icon in the status bar. They don't drop down over the screen like a WhatsApp message, so the user has to pull the shade down to see them.
- Cause: the Android channel `reminders` was created with `AndroidImportance.DEFAULT`. Android shows a notification on top of the screen (heads-up) only on a HIGH importance channel.
- Fix: a new channel `reminders-popup` with `AndroidImportance.HIGH`, with the same name ("Study reminders"). Android doesn't let an app raise the importance of a channel it already made, so the old `reminders` channel is deleted once the new one exists.
- Effect: study reminders and word notifications now drop down over the screen with the default sound. Users who find it too much can lower it in the phone's settings for the app.
- Expo Go uses its own channel, so the change only shows in a store build.
- Test: `sync.test.ts` checks that the channel is HIGH and that the old one is deleted.

## 2026-11-07 — 1.3.1 store build crashed at launch: R8 removed WorkManager's database constructor — 🟨 (1.3.2 build, checked on the emulator before handing over)
- User report: the 1.3.1 build from Google Play closed at once, before any screen. Expo Go worked.
- Reproduced on the Android 37 emulator. The 1.3.1 AAB was downloaded from EAS, turned into a universal APK with bundletool and signed with the debug key. Logcat:
  `NoSuchMethodException: androidx.work.impl.WorkDatabase_Impl.<init> []` at `androidx.work.WorkManagerInitializer.create`.
- Cause: `expo-background-task` (added in 1.3.1) uses WorkManager, which builds its Room database by reflection when the app process starts. R8, on by default for SDK 58 release builds, removed that constructor.
  - Expo Go has no R8 and does not run background tasks, which is why it never showed there.
- Fix: installed `expo-build-properties` (with `expo install`, from npmjs) with `android.extraProguardRules` that keep the constructors of `RoomDatabase` subclasses and of `WorkDatabase_Impl`.
- Version 1.3.2.
- Lesson: any release that adds a native module gets a store-like build checked on the emulator (or a phone) before it is handed over. The emulator steps are in docs/RELEASE.md.

## 2026-11-06 — Decks tab: a labelled "Add new deck" button — 🟨 (waiting for on-device test)
- User feedback: the only way to add a deck was the "+" icon at the top right, which has no label and is hard to find the first time.
- Added a **"+ Add new deck"** button to the decks list (`add-deck-top`). It is a `secondary` button, like "+ Add card" in a deck, and sits above "Browse starter decks". The "+" icon in the header stays.
- New string `decks.addNew` (EN/FR/AR).
- "Browse starter decks" below it is now a `secondary` button as well. Before, it was a `ghost` one, which looked like plain text.
- Both buttons sit at the **top of the list**, under the daily goal and above the language filter. When there are many decks they stay visible without scrolling down.
- Test: the button is labelled and creates a second deck.
- Checks: typecheck, lint, colors, prettier and 1137/1137 tests are green.

## 2026-11-06 — A mistake moves on; missed words come back in rounds at the end — 🟨 (waiting for on-device test)
- User request: a wrong answer no longer brings the word back again and again until it is right. The next word comes. At the end, the user is offered the missed words again. If some are still wrong after that round, they are asked again ("N words still to get right: practise again, or finish?"), and so on.
- `useStudySession`: every word is shown once per round in every method. Before, only Leitner did this; SM-2 and practice re-queued an "again" after 3 cards.
  - `inSessionDelay` is always "not in this session". `PRACTICE_RETRY_MS` was removed.
  - The scheduler still saves each answer as before. SM-2 "again" keeps the word due soon, so it also comes back in the next sessions.
- `SessionSummary` has a new `round` prop.
  - When words were missed, it shows a card `study-retry-prompt` with "You got N words wrong. Practise them again now?" (round 1) or "N words still to get right. Practise them again, or finish?" (later rounds).
  - The card has two buttons: **Practise the N words again** (`study-retry`) and **Finish the session** (`study-done`).
  - Without mistakes there is only **Done**.
- EN/FR/AR strings: `study.retryPrompt`, `study.retryPromptAgain`, `study.finishSession`, and a new text for `study.retryForgotten`.
- Tests (intended behaviour change; the old expectations were "the Again card comes back in the session"):
  - study: moves on, offered at the end, asked again after a second miss, no prompt once all are right; summary and logs over two rounds;
  - choice: the missed word is offered at the end;
  - difficulty: mistakes counted per round, the badge from all answers;
  - memorization: the new button text.
- Checks: typecheck, lint, colors, prettier and 1136/1136 tests are green.

## 2026-11-06 — Android: words read aloud in the phone's language — 🟨 (waiting for on-device test)
- User report: in a French → Arabic deck, French words were read with an English voice, in Listening and in Flashcards.
- Cause (expo-speech on Android, `SpeechModule.speakOut`): the locale is built with `Locale.Builder().setLanguage(language)`, which only accepts a bare language code.
  - We passed "fr-FR", which throws `IllformedLocaleException`. The fallback is `Locale.getDefault()`, the phone's language.
  - So on Android every deck language was read in the phone's language.
- Fix: new `speechLanguageFor(code, platform)` in `lib/speechLanguage.ts`. Android gets the bare language ("fr", "de", "ar"); iOS keeps the full locale ("fr-FR"). `speak()` uses it.
- Tests: `speechLanguageFor` on Android and iOS, and `speak` on Android passes "fr".
- Checks: typecheck, lint, colors, prettier and the full test suite are green.

## 2026-11-06 — Deck screen: "Add words with AI" looks like "Add card" — 🟨 (waiting for on-device test)
- User feedback: the AI button was a `ghost` button, which looked like a note, not like a button.
- It is now a `secondary` button, the same style as "+ Add card" below it.
- No test change: only the style changed.
- Checks: typecheck, lint, colors, prettier and the deck tests are green.

## 2026-11-06 — Share deck: save the file on this phone — 🟨 (waiting for on-device test)
- User request: the WordNest file, the PDF and the CSV could only be sent to someone through the share sheet. There was no way to keep a copy for yourself.
- The Share deck screen has a new card, **Save on this phone**, with three buttons: Save WordNest file, Save as PDF, Save as CSV (testIDs `save-file`, `save-pdf`, `save-csv`).
  - Android: the system folder picker opens (`Directory.pickDirectoryAsync`, so no storage permission is needed). The file is written in the chosen folder, for example Downloads. A "Saved" alert names the file.
  - Closing the picker does nothing. Other errors are shown (`share.saveFailed`).
  - iOS has no such picker, so the share sheet opens; it has "Save to Files".
- `files.ts`:
  - `ExportAction` = `share` | `save`; `ExportResult`; `saveToDevice`.
  - The `CSV_TYPE`, `DECK_FILE_TYPE` and `PDF_TYPE` constants.
  - `shareTextFile`, `shareCsvFile`, `shareDeckFile` and `shareDeckPdf` take the action; it defaults to `share`, so other callers behave as before.
- EN/FR/AR strings: `share.saveTitle`, `saveHelp`, `saveFile`, `savePdf`, `saveCsv`, `savedTitle`, `savedMessage`, `saveFailed`.
- The jest file-system mock gained `Directory.pickDirectoryAsync`, `createFile`, `File.name` and `bytesSync`.
- Tests:
  - Android saves all three formats in the picked folder, with no share sheet;
  - closing the picker saves nothing and shows nothing;
  - a failure is explained;
  - iOS opens the share sheet.
- Checks: typecheck, lint, colors, prettier and 1133/1133 tests are green.

## 2026-11-06 — Nouns always come with their article (AI and old starter decks) — 🟨 (waiting for on-device test)
- User feedback (repeated): many French and German words had no article, so their gender could not be learnt.
- Checked against the official A1 parts of speech. In the current starter data, every noun translated as a noun has its article (460 FR, 451 DE). The 46 cards without one are verbs, colours, adverbs or greetings.
  - Fixed one: `front` was "Vorderseite" (a noun with no article) next to "devant / أمام". It is now "vorne", with the note "in front (of)". Studio commit e2c4b55; data rebuilt with `--skip-images`.
- Cause 1, AI: the prompts never asked for articles, so "Generate a deck", "Suggest translation" and "Examples" gave "pomme" or "Apfel".
  - New `articleRule(source, target)` in `supabase/functions/ai-assist/logic.ts`, added to the translation and deck prompts when a language is gendered (fr, de, es, it, pt, nl).
  - The rule: every noun with its definite article (FR `l’… (m)/(f)`, DE `die … (Pl.)`), the same number in both languages, and no article on other words.
  - The own-key path uses the same code. The server path needs `npx supabase functions deploy ai-assist`.
- Cause 2, old starter decks: decks added before the article fix keep "pomme".
  - New `refreshStarterArticles(db, now)` (`starter/articles.ts`) runs once (setting `starterArticlesRefreshed`, in `useStarterImagesRestore`). It updates cards that differ from the current starter word by the article or gender mark only (`withoutArticle`), and bumps `updatedAt` so the change syncs.
  - Words the user edited are left alone.
  - Deck recognition moved to `existingStarterDecks` (shared with the picture restore).
- Tests:
  - `withoutArticle`;
  - an old deck gets its articles, an edited word stays, a second run does nothing;
  - a German-learnt deck;
  - the article rule and the prompts;
  - the hook sets the flag.
- Checks: typecheck, lint, colors, prettier and 1129/1129 tests are green.

## 2026-11-06 — Word notifications: an endless round through all the words, refilled in the background — 🟨 (waiting for on-device test)
- Goal (from the user): with 1000 words every 2 min, every 2 min a word comes until all 1000 have come, however long it takes, and then they all come again. With 10 words: the 10, then again. It must keep going without opening the app.
- Replaces the DAILY approach of the entry below. A daily notification repeated the same word at the same time every day, so with more words than notifications a day, most words never came.
- How it works now:
  - One-off notifications at the next slots. Caps: Android 400 (the system allows 500 alarms per app); iOS 40.
  - A **cursor** is saved in the local setting `wordCursor` as `{ index, after }`. It records how far the round got.
    - On each plan, `advanceWordCursor` counts the slots that fired since then. If the plan ran out, it counts no more than the planned ones, so no word is skipped.
    - The plan then continues from the next word.
    - Round `r` is all the words shuffled with `seededRandom(r)`, so every word comes exactly once per round.
    - The pool is ordered by card id.
    - Turning off, having no words or having no permission pauses the round; it continues from the same word later.
  - **Background refill**: `expo-background-task` and `expo-task-manager` are installed with `expo install` from npmjs, with the config plugin added.
    - Task `wordnest-refill-notifications`, at least every 60 min (the phone picks the moment). It opens the DB, runs the migrations, sets the stored language and calls `syncReminders`.
    - It is defined in `background.ts` (imported first in `_layout.tsx`).
    - `refillTask.ts` registers it while any notification is on and removes it otherwise. Registration lives in its own module, so there is no import cycle.
  - Removed: `dailyWordTimes`, `effectiveEveryMinutes`, `slotNumber`, the `daily` trigger and `wordNotif.stretched`.
  - New: `wordSlotsAfter` (no 3-day limit) and `isValidWordCursor`.
  - Settings shows "Every word comes once, then the round starts again (about N days per round)". When a day needs more than the cap, it also explains the background refill (`wordNotif.round`, `wordNotif.refillAuto`, EN/FR/AR).
- Known limit: some phones (Xiaomi, Huawei, Oppo…) may stop background work. Then the notifications stop after the 400 planned ones (about 13 h at every 2 min) until the app is opened, and no word is skipped.
- Tests:
  - 1000 words every 2 min, re-planned 150 at a time: all 1000 once, then all 1000 again;
  - 10 words in rounds;
  - re-opening continues;
  - a plan that ran out skips nothing;
  - pause and resume;
  - cursor validation;
  - the sync saves and continues the cursor;
  - the background task is defined, plans, and is registered / unregistered / skipped when the phone restricts it;
  - Settings texts.
- Checks: typecheck, lint, colors, prettier, 1123/1123 tests and expo-doctor 20/20 are green.

## 2026-11-06 — Word notifications keep coming without opening the app; exact timing on Android — 🟨 (the DAILY part was replaced by the entry above; exact timing stays)
- Goal (from the user): word notifications must keep coming even if the app is not opened for 24 h or more.
- Bug: the plan was one-off notifications for 3 days, capped at 200 on Android and 40 on iOS. With "every 2 min" (361 a day), that covered about 6.5 hours, and then nothing came until the app was opened.
- Fix: each time of the day is now one **DAILY** notification with a word.
  - Android re-arms it itself after it fires, and after a reboot. iOS repeats it.
  - They keep coming without the app being opened. Opening the app moves on to the next words, using the slot numbering from the entry below.
  - The caps now count notifications per day: Android 400 (the system allows 500 alarms per app), iOS 40.
  - When the chosen interval needs more notifications a day than the cap, `effectiveEveryMinutes` stretches it to a multiple. Example: 0–23 h every 2 min becomes every 4 min on Android. Settings says so (`wordNotif.stretched`).
  - New: `dailyWordTimes`. `wordSlots`, `WORD_PLAN_DAYS` and the `wordNotif.refill` message were removed: there is nothing to refill any more.
- Late and grouped delivery on Android: added `android.permission.SCHEDULE_EXACT_ALARM`.
  - For intervals of 30 min or less, when exact alarms are not allowed (the default on Android 14+), Settings shows a hint and an **Allow exact timing** button.
  - The button opens Android's "Alarms & reminders" screen (`requestExactAlarmPermissionsAsync`). The status is checked again when the user comes back.
  - `USE_EXACT_ALARM` was not used: Play allows it only for alarm and calendar apps.
- EN/FR/AR keys: `wordNotif.stretched`, `wordNotif.exactHint`, `wordNotif.exactAllow`.
- Tests: rewritten for daily times. These are intended changes:
  - one daily notification per time;
  - rounds;
  - re-planning keeps going;
  - caps and stretching;
  - sync schedules `daily` triggers for words and `date` triggers for study reminders;
  - Settings shows the stretched interval on iOS, and the Android exact-timing button.
- Checks: typecheck, lint, colors, prettier and 1114/1114 tests are green.

## 2026-11-06 — Word notifications: no restart after re-planning — 🟨 (waiting for on-device test)
- Bug: after the app was opened again (or after a study session, or after clearing the notifications and coming back), the words already shown came first again.
  - Cause: every re-plan shuffled the words with the day's seed, starting from the first slot still ahead. So the round started again from its first word.
- Fix:
  - `slotNumber(at, settings)` numbers every slot in one count, day after day.
  - A slot's word now depends only on that number: round `r` is shuffled with `rngFor(r)`. A re-plan therefore continues where it was.
  - `getWordPool` now orders by card id, so the shuffle is the same each time.
- Tests:
  - "every word once before repeating" is now checked per round of slot numbers instead of "the first 3 slots of the plan". This is an intended change: a plan can now start in the middle of a round.
  - New tests: re-planning at 9:11 gives the same words as the 9:00 plan for the same times; slot numbering across days.
- Not fixed in code (Android): without the "Alarms & reminders" (exact alarm) permission, Android delivers these notifications late and in batches. For example, with "every 2 min" they arrive 3 at a time every ~6 min. See the expo-notifications `setAndAllowWhileIdle` fallback.
- Checks: typecheck, lint, prettier and 1113/1113 tests are green.

## 2026-11-06 — Release 1.3.1: starter pictures in the store build — 🟨 (waiting for on-device test of the store build)
- Bug: in the 1.3.0 Play Store build, starter decks had no pictures. Expo Go showed them.
  - Cause: in an Android release build, `Asset.fromModule` gives an image only a resource name (`assets_starter_apple`, no `file://`). It also marks the image as already downloaded, so `downloadAsync()` does nothing and copying from that name fails.
  - The first failure stopped the whole loop, and the `.catch` hid it.
- Fix in `attachImages.ts`:
  - `bundledFileUri` resets `downloaded` when `localUri` is not a plain file, so expo-asset copies the resource into the cache.
  - Each picture is now attached in its own `try`, so one failure no longer stops the others.
- New `restoreStarterImages(db)`: gives pictures to starter decks already on the phone, matched by name, including "(2)" copies.
  - `useStarterImagesRestore` (in `_layout.tsx`) runs it once per phone, guarded by the new local setting `starterImagesRestored`.
  - A picture the user removes later is not put back.
- Version 1.3.1.
- Tests:
  - an Android store-build asset mock;
  - one failing picture;
  - restoring, including copies, decks in another language, and running twice;
  - the hook runs only once.
- Checks: typecheck, lint, colors, prettier and 1111/1111 tests are green.

## 2026-11-05 — Release 1.3.0 build — ✅ (build started; on-device check in internal testing)
- `app.json` version is 1.3.0 (versionCode increments remotely). The release notes and an R8 warning are in docs/RELEASE.md.
- `assets/gallery/` (the studio's 26 MB of PNGs) is now git-ignored, so EAS does not upload it.
- Branch `upgrade/sdk-58` merged into `main` (fast-forward).

## 2026-11-05 — Starter decks: articles and matching number — 🟨 (waiting for on-device test)
- Done:
  - French and German nouns show their gender: `la pomme`, `l’orange (f)`, `der Apfel`, `die Leute (Pl.)`. That is 449 nouns, fixed in the studio dictionary.
  - Collective Arabic words that translated a singular are now singular (حبة طماطم، بصلة…).
  - English plural-only words carry a note ("always plural in English").
  - The build script now takes the dictionary `notes` column as the card note.
  - The starter data was rebuilt with `--skip-images`.
- The E2E testID guard now skips the generated `src/features/starter/images.ts`. Its picture ids (e.g. "purple") looked like testID values and broke the guard's self-check.
- Tests: the expectations were updated to the article forms ("der Film", "la seconde"). This is an intended data change.
- Checks: typecheck, lint, prettier and 1106/1106 tests are green.

## 2026-11-05 — Starter decks: choose the language to learn — 🟨 (waiting for on-device test)
- Done:
  - The Starter screen and the intro have **I learn** (English, French, German, Arabic) and **Translations in**, which lists the three other languages. Example: learn Arabic with German translations. Every word exists in all four languages.
  - Deck name: "<language learnt> · <topic>" in the app language. Only English says "A1" ("English A1 · Food & drink", "German · Food & drink"), because the list is the official English A1 list and not the Goethe list. The description says so too.
  - Deck data now stores the topic name, not fixed titles. `starterTitle`, `starterItems(deck, source, target)`, `translationLanguages` and `defaultTarget` are in `decks.ts`.
  - "Already added" is checked per language learnt.
  - Words that share a spelling in the language learnt (film / movie → "Film") are both kept, with the English word as a note (import mode `keep`). Pictures are matched by word + translation.
  - New shared component `StarterLanguagePicker`.
  - EN/FR/AR strings: `starter.learn`, `starter.descriptionOfficial`, `starter.descriptionWords`, and a new `starter.intro`. The old `onboarding.translations` key was removed.
- Tests: the starter tests were rewritten for the new API (an intended change: decks have no fixed title any more). They cover:
  - all four languages on every card;
  - unique word + note in every direction;
  - deck names (A1 only for English);
  - default translation language;
  - Arabic → German import;
  - film / movie in German;
  - pictures in another direction;
  - the Starter screen choosing Arabic → German.
- Checks: typecheck, lint, check:colors, prettier and 1106/1106 tests (E2E testID check included) are green.

## 2026-11-05 — Starter decks also translate into German — 🟨 (waiting for on-device test)
- Done:
  - The A1 starter decks can be added with German translations (English → German), next to Arabic and French. They use the studio's `de` column.
  - The Starter screen and the intro offer Arabic, French and German.
  - The build script has a new `--skip-images` flag, so the words can be rebuilt without converting the pictures again.
- Tests added:
  - every card has a German translation;
  - the Starter screen adds Greetings in German (thank you → Danke).
- Checks: typecheck, lint, prettier and 1096/1096 tests are green.

## 2026-11-05 — Starter decks: the English A1 words with pictures — 🟨 (waiting for on-device test)
- The user's decisions:
  - The gallery becomes the starter decks, one deck per topic.
  - All 902 words go in, even the ones without a picture.
  - The old starter decks (100 essential words, everyday verbs, travel phrases) are replaced. Decks users already added are not touched.
  - The pictures are bundled in the app, shrunk.
- Done:
  - 20 starter decks "English A1 · <topic>" (EN/FR/AR titles), translations into Arabic or French, 902 cards, 744 with a picture.
  - The words and translations come from WordNest Studio (`curriculum/en/A1.csv`). The DE/FR/AR translations of all 902 words were added there and committed in the studio.
  - `node scripts/build-starter-decks.js` builds three things:
    - `src/features/starter/data/en-a1.json`;
    - `assets/starter/*.webp` (192 px, 3.6 MB in total; the gallery PNGs were 26 MB);
    - `src/features/starter/images.ts` (picture id → `require`).
  - The input gallery stays in `assets/gallery/` and is not committed: it is the studio's output.
  - Pictures: after a starter deck is added (from the Starter screen or the intro), `attachStarterImages` copies each bundled picture into `card-images/` and sets `imageUri`, like a picture the user picked. The deck opens at once and the pictures arrive a moment later. `imageUri` is not synced, as before.
  - Homonym labels become a note: "second (time)" → term "second" with the note "time".
  - `expo-asset` was added with `npx expo install`, from registry.npmjs.org. Its config plugin was added to app.json.
  - The intro and Starter screen texts were updated (EN/FR/AR).
  - Pictures: Microsoft Fluent Emoji 3D, MIT. The license sits in `assets/starter/`.
- Intended test changes:
  - The starter tests use the A1 decks: Greetings (21 words) instead of 100 essential words, and Everyday verbs / Travel instead of the old ids.
  - The minimum deck size went from 30 to 20, because topic decks start at 21.
- Tests added:
  - 20 decks and 902 words; every picture id is bundled, and at least 744 words have a picture; homonym notes.
  - `attachImages.test.ts`: pictures are copied into `card-images/` as `.webp`, words without a picture are left alone, and a second run does nothing.
- Checks: typecheck, lint, check:colors, prettier and 1095/1095 tests are green. `expo export --platform android` bundles the 744 pictures.

## 2026-11-05 — Decks tab: filter by language pair — 🟨 (waiting for on-device test)
- Done:
  - On My decks, a row of chips sits under the daily goal: **All**, plus one chip per language pair the user learns (source → target, e.g. "English → French"). The pair with the most decks comes first. Tapping a chip shows only that pair's decks.
  - The row only appears when the decks have 2 or more pairs. With a single pair it would change nothing.
  - If the chosen pair has no deck any more (all of them deleted), the list goes back to All.
  - The filter lives in screen state and is not saved.
  - Pure logic is in `src/features/decks/languagePairs.ts`. The UI is in `DeckLanguageFilter.tsx`.
  - EN/FR/AR strings: `decks.filterAll` and `decks.filterLabel`.
- Tests added:
  - `languagePairs.test.ts`: order, both directions kept apart, All, the fallback.
  - `deckLanguageFilter.test.tsx`: no row with one pair, chips and filtering, back to All after a delete.
- Checks: typecheck, lint, check:colors, prettier and 1005/1005 tests are green.

## 2026-11-05 — New words per session instead of per day — 🟨 (waiting for on-device test)
- Why: the user finished the first 20 words of a deck and could not go on until tomorrow. They want to learn new words at any time. The setting should control how many come in each session.
- Done:
  - `remainingNewToday` (limit minus the words introduced today) is replaced by `newCardsPerSession`, which is the deck's limit. Every session takes the next N new words, oldest first. Deck counts and the Review tab show the next batch right away.
  - Settings label: "New words per session" (EN/FR/AR) and its hint and summary. testID `new-cards-per-session`.
  - The Review tab's "waiting" line only shows when the limit is 0: "N new words waiting: set new words per session in Settings".
- No migration: the DB column `new_cards_per_day`, the Supabase field and the setting key `newCardsPerDay` keep their names, so synced data and saved settings carry over. Only their meaning changed.
- Intended behaviour change in the tests:
  - The `remainingNewToday` test now checks that `newCardsPerSession` does not subtract today's words.
  - "study counts subtracts…" now expects no subtraction.
  - The Review "waiting for tomorrow" test became two tests: the next word right after a session, and the waiting line at limit 0.
  - The Settings summary text changed.
- Tests added:
  - repository: the next session brings the next new cards on the same day.
  - study.test: a second session on the same day continues with the next word.
- Checks: typecheck, lint, check:colors, prettier and 996/996 tests are green.
- Follow-up (user):
  - The default is now **7** new words per session, instead of 20. The stepper moves by 1 instead of 5, so 7 can be reached and small values are easy to set.
  - Only the setting default changed. Existing decks keep their stored value, and new decks use the setting. A user who never changed the setting gets 7 for new decks.
  - Tests updated for the new default: settings defaults, the stepper (7 → 6), the summary, and the starter deck count (7). The directions test sets 20 so that it still counts both directions.

## 2026-11-05 — Upgrade to Expo SDK 58 — 🟨 (waiting for on-device test)
- Why: the current Expo Go only runs SDK 58 projects ("Project is incompatible with this version of Expo Go").
- Done: `expo@^58.0.23` + `npx expo install --fix`.
  - React Native 0.86 → 0.88.1 and React 19.2 → 19.3.
  - react-native-gesture-handler 2 → 3, reanimated 4.7, worklets 0.13, webview 14.
  - jest 29 → 30 and @types/jest 30.
- The lockfile was regenerated, because the old one pinned expo-router 57's `@expo/ui` and blocked the install. It resolves only from registry.npmjs.org.
- Code changes for the breaking changes:
  - expo-file-system `File.write()` is async now, so we use `writeSync()` (same behaviour). The jest mock has both.
  - RN 0.88 strict TypeScript API:
    - `StyleSheet.NamedStyles` is gone, so `makeStyles` defines its own type from `ViewStyle | TextStyle | ImageStyle`.
    - Refs use `TextInputInstance` and `ScrollViewInstance`.
    - `Linking.openURL` resolves to `void`, so the test mocks resolve `undefined`.
    - `@expo/vector-icons` still uses the old `ColorValue` type, so the color is cast once in `Icon`.
- Checks:
  - `expo-doctor` 20/20, typecheck, lint, check:colors and 994/994 tests are green.
  - `expo export --platform android` bundles.
  - `format:check` only flags the untracked `scripts/video/episodes/ep01-de-en.json`. It is not part of the app; it now lives in wordnest-studio.
- Follow-ups:
  - Test on the phone with Expo Go (SDK 58).
  - Next EAS build: R8 minification is now on by default in release builds. Test the release build before uploading. If something breaks, turn it off with expo-build-properties.

## 2026-10-20 — Arabic explainer video + video tools in the repo — ✅
- Done: `docs/store/screenshots/wordnest-explainer-ar.mp4` (61 s): Arabic interface (right-to-left) with English → Arabic decks, espeak-ng Arabic narration (user's choice: the only Arabic neural voice found, Piper "kareem", has no clear license), mirrored layout (phone left, Nesty right), Arabic titles/subtitles.
- The scratchpad that held the video tools was wiped, so they now live in `scripts/video/` (nesty.py, synth.py, build.py, configs for EN/FR/DE/AR, README). New: right-to-left mode; Arabic text is shaped by Pillow's raqm (reshape + bidi only as a fallback).
- Gotchas: in Expo Go the Arabic layout turns right-to-left only after a JS reload and a screen change; mirrored taps (Good on the left, close on the right, tabs reversed).

## 2026-10-20 — Landing page in German — ✅
- Done: `docs/site/de/` (German texts, German explainer video SvLorV7KkRQ, German poster); the language switcher and hreflang links now list EN · FR · DE · AR. The FAQ says the app itself is in English, French and Arabic.

## 2026-10-19 — Landing page (static, EN/FR/AR) — ✅
- Done: `docs/site/` — static landing page for GitHub Pages (hero with Nesty, how it works, features, screenshots, explainer video, PDF sharing, FAQ, Google Play button with a website referrer). English at the root, `fr/`, `ar/` (RTL), light/dark, mobile-first. Pages are generated from one template by `npm run site` (`scripts/build-site.js`); see `docs/site/README.md` to publish.
- Videos: YouTube (EN M71k04ohaAQ, FR CK3e4udOOCQ, DE SvLorV7KkRQ) behind a click-to-play poster; links to the other languages under it. Site size 10 MB → 0.7 MB.
- Decision: plain static HTML instead of a React project (no logic, better SEO and speed, free hosting next to the privacy policy). The privacy policy URL is unchanged.

## 2026-10-19 — Onboarding: no dead end after the starter deck, Skip on every page — ✅
- Fix: finishing the intro with the starter deck replaced the whole stack with the deck screen, so it had no back button (and Android back closed the app): new users could only study. Now Decks stays underneath and the deck is pushed on top.
- Skip is shown on every intro page, the last one too (skipping there adds no deck).
- Tests added: onboarding.test.tsx (back from the starter deck reaches Decks; Skip on the last page). Both fail on the old code.

## 2026-10-17 — Release 1.2.0 build — ✅
- Done: version 1.2.0 in app.json. `eas env:list` showed no variables (the 1.1.0 build still had a working cloud config, per the user), so the public Supabase URL + publishable key were added to the production and preview environments (same values). Production build started on EAS.

## 2026-10-17 — Store screenshots + multiple-choice layout fix — ✅
- Done: 8 phone screenshots (1080×1920), a 1024×500 feature graphic and a 42 s tour video in `docs/store/screenshots/`, made on the emulator with demo decks (English → French, Deutsch → العربية; word pictures are Noto emoji, Apache 2.0). The demo-data screen used for it was temporary and is not in the app.
- Fix found while shooting: in Multiple choice, the answer details (picture + example) overlapped the last options when they didn't fit (the options list had `flex: 1` and shrank). The mode is now one scrollable column that scrolls to "Continue" once answered.
- Tests added: choice.test.tsx (options, feedback, example and Continue in one scroll column).

## 2026-10-17 — Leitner minutes / hours only in test builds — ✅
- Done: the minutes / hours choice for Leitner boxes is shown only in development (`__DEV__`) or in a build with `EXPO_PUBLIC_LEITNER_TEST_UNITS=true` (`src/features/study/leitnerUnits.ts`). Store builds always use days, and a unit saved earlier in a test build is read as days (`effectiveLeitnerUnit`) in Settings and in study.
- Tests added: leitner.test.ts (`effectiveLeitnerUnit`); memorizationRelease.test.tsx (no unit chips; saved hours studied as days). Existing hours tests still run (Jest is a dev build).
- Behaviour change: release users no longer see the unit chooser.

## 2026-10-17 — Word pictures in the PDF export — ✅
- Done: each card with a picture shows it as a small framed thumbnail (72px, white frame) in the exported PDF. Pictures are resized to 360px JPEG and embedded as data URIs (`src/features/share/pdfImages.ts`), so the PDF works offline. `getExportCardsWithImages` feeds the PDF; the JSON/CSV export is unchanged.
- Tests added: pdf.test.ts (picture only for safe `data:image` URIs, `javascript:` rejected); share.test.tsx ("the PDF shows the pictures of the words").
- Decisions: a picture that fails to resize is skipped (the card still prints). Pictures are processed one by one to keep memory low.

---

## 2026-10-17 — Card pictures in a consistent frame (user request)
- New `CardImage`: every card picture sits in the same white frame (theme token `colors.imageFrame`), with the app border and radius, fixed height (`sizes.imageFrame` 180 / `imageFrameCompact` 120) and the picture centred with `contain` (no cropping or stretching). Used for the answer extras in study (regular and compact), the card editor preview and the picture-search preview.
- Tests added (986 total): frame style and contain, compact size.

## 2026-10-17 — Picture search inside the app (user: the browser → download → gallery flow was clumsy)
- "Search on Google Images" now opens a full-screen picker **inside the app** (`ImageSearchModal`, `react-native-webview` — in Expo Go; `expo-web-browser` removed): the word is pre-filled (editable, Search reloads), Google Images loads in a WebView, an injected script turns a tap on a picture into a message with its address (instead of Google's viewer); a panel shows the picture with **Use this picture** / Choose another. Using it downloads the image (https) or decodes it (data: URI thumbnails), shrinks it like other card pictures and stores it in the app (`saveCardImageFromUrl`). No download / gallery step, no API or key.
- Note: relies on Google's mobile page markup (best effort); if a picture can't be saved the panel says so.
- Intended test change: the browser-flow test was replaced. Tests added (984 total): URL, opens with the word, tap → Use → picture on the saved card, data-URI thumbnails + Choose another, new search reloads.

## 2026-10-17 — Search a picture on Google Images (user request)
- Card editor → Picture: **Search on Google Images** (disabled until the word is typed) opens Google Images for the word in the in-app browser (`expo-web-browser`, public registry). The user saves a picture there (long press → Download); when the browser closes the app asks "Found a picture?" → **Choose from gallery** (existing picker: resize + save in app files). No API, key or cost; a hint explains the steps. `googleImagesUrl`.
- Tests added (982 total): URL building, button disabled without a word, opens the right URL, then offers the gallery picker.

## 2026-10-17 — Update prompt (user request)
- Supabase table `app_config` (`20261017100000_app_config.sql`: one row per platform with `latest_version` / `min_version`, readable by everyone, editable only in the dashboard). On start and when coming back to the foreground (at most hourly) the app reads it: below `min_version` → **Update required** (modal can't be closed, only "Update on Google Play"); below `latest_version` → **Update available** with Later (remembered per version in `updateDismissedVersion`). Offline / no cloud / bad data → nothing shown (never blocks). `features/update/` (pure `version.ts`, `check.ts`, `hooks.ts`, `UpdatePrompt`). Release doc explains when to bump each value.
- Tests added (979 total): version compare/validation/status/Later rules, policy fetch (ok, offline, missing, invalid), prompt (none, optional → store link + Later, required → no Later).

## 2026-10-17 — Mark a word as mastered while studying (user request)
- Study screen (also in practice / friendly review; not in Match): **⋮** next to the counts → "Mark as mastered" → confirmation ("moves to box 7, comes back in 2mo") → every direction of the word goes to box 7 (`repetitions` 7, Leitner box-7 interval; with SM-2 at least 60 days) and the word leaves the session. Not logged as a review. `markMastered`, `useStudySession().masterCurrent`.
- Tests added (970 total): confirm moves both directions and removes the word, cancel changes nothing, works in practice.

## 2026-10-17 — Deck long-press: Practice all words (user request)
- The deck actions sheet adds **Practice all N words**: a friendly practice of every word of the deck (up to 200; schedule unchanged, nothing logged, no time labels), with a note that practice doesn't change review times. `useStudySession(..., { all })`, `/study?practice=1&all=1`.
- Test added (967 total).

## 2026-10-17 — Review tab: difficulty badges → friendly review (user request)
- Review tab (both when there is something to study and when all is done): **Difficult words** card with the three badges (Medium · Difficult · Very difficult) and how many words have each; a badge with 0 words is disabled. Tapping one starts a **friendly review** of exactly those words (practice: schedule unchanged, nothing logged; header "Friendly review · Difficult"). `useDifficultyCounts`, `getPracticeItems(..., cardIds)`, `useStudySession(..., { level })`, `/study?level=1|2|3`.
- Practice and friendly review hide the "1m / 4d" labels on the answer buttons (answers don't reschedule): `hideIntervals` on modes / `RatingButtons`.
- Tests added (966 total): badge counts & disabled state, friendly review shows only that badge's words, no interval labels, and leaves schedule/logs untouched.

## 2026-10-17 — Leitner logic review
- Reviewed the whole flow (new word → box 1; due & right → next box; due & wrong → previous box, min 1; any answer before the due time → no change; box 7 → stays memorized; one pass per round + optional retry of forgotten words; switching SM-2 ↔ Leitner keeps progress via `repetitions`/interval; each study direction has its own box).
- Fixed one inconsistency: difficulty-badge caps (meant for SM-2) were shortening Leitner box intervals, making words climb faster than the user's settings. In Leitner the box interval now decides; badges still show. Test added (964 total).

## 2026-10-17 — Study rounds: progress bar, no repeats in Leitner, review forgotten words (user request)
- Study screen: a **progress bar** under the header fills as the round goes (answers / (answers + left)).
- Leitner: each word is shown **once per round** (no in-session requeue). The summary says the round is done and offers **Review the N forgotten words again** (words whose last answer was "again"), which starts another round with them (`retryForgotten`, `forgottenCount`, `round`).
- Leitner rule extended: an answer **before the word is due** never changes it — right or wrong — so a word just sent back a box isn't sent back again in the retry round, until that box's review time.
- Intended test changes: "early wrong demotes" → "early wrong doesn't demote again"; the in-session repeat test became the round/retry flow. 963 tests.

## 2026-10-17 — Leitner: no box climbing before the review time (user report)
- Problem: with short intervals, a word requeued in the same session could be answered again before it was due and jump boxes immediately.
- Rule now: a right answer **before the word is due** keeps it in its box with the same review time (still recorded as an answer); right on time or late → next box; wrong at any time → previous box.
- Tests added (963 total): early right keeps box & due, early wrong demotes, due/late right climbs, study session with minute boxes doesn't climb on the in-session repeat.

## 2026-10-17 — Leitner box intervals in minutes / hours / days (user request)
- Settings → Memorization method → Leitner: **Box intervals in** Minutes / Hours / Days (`memorization.leitnerUnit`, default days; older settings = days). Labels and summary follow the unit; a note says minutes/hours are for trying the method. The scheduler gets fractional days (`leitnerIntervalsInDays`).
- Intended test change: the stored memorization setting now includes `leitnerUnit`. Tests added (959 total): unit conversion, old settings/unknown unit, Settings hours flow, study with hours (1h interval).

## 2026-10-16 — Deck overview UX: due badges, next review, long-press actions, review by deck (user request)
- Decks tab: each deck shows a **red badge** with the number of words to review now; when nothing is due, "Next review in 3h" (`getNextDueByDeck`, `useNextDueByDeck`). Hint "long-press a deck for quick actions".
- **Long press on a deck** → bottom sheet: method picker (study mode for that deck), **Review N words** (only due), **Learn N new words** (only new), Open deck. `StudyScope.only = 'due' | 'new'`, `/study?only=`.
- Review tab: **Decks to review** list (most reviews first) with red due badge and new count; tapping studies that deck. The screen scrolls when there is something to study.
- Tests added (955 total): next-due query, only due / only new queues, deck badges & next review, long-press review / learn, review-by-deck list order + counts + tap.

## 2026-10-16 — Leitner boxes + Practice anyway (user request)
- **Memorization method** (Settings): Smart (SM-2, unchanged) or **Leitner boxes**: 7 boxes, each with a user-set interval in days (default 1·2·4·7·14·30·60, strictly increasing, steppers bounded by neighbours, reset). Right (Hard/Good/Easy) → next box, wrong (Again) → previous box (min 1), a word past box 7 stays memorized there. `scheduler/leitner.ts` (pure): the box lives in `repetitions` (0 = new), so switching methods keeps progress (no migration). In Leitner, the flashcard shows only Again / Good with the box intervals; difficulty caps still apply. Setting `memorization`.
- **Practice anyway**: when nothing is due (deck screen, Review tab, empty study screen), practise the words that come back soonest (20, then new ones). Answers don't change the schedule and aren't logged; a missed word comes back once; header shows "Practice · schedule unchanged". `getPracticeItems`, `useStudySession(..., { practice })`, `/study?practice=1`.
- Tests added (950 total): Leitner rules (boxes, right/wrong, top box, custom days, preview, validation), setting defaults/validation, Settings Leitner flow, Leitner study (2 buttons, box move), practice keeps schedule & logs untouched, practice from the empty study screen.

## 2026-10-16 — Report AI answers (Google Play AI-generated content policy)
- 🚩 Report on every AI result (suggestion, each example, each word of an AI deck preview): Offensive or harmful / Wrong or misleading → the item is removed and the report is inserted into the new Supabase table `ai_reports` (`20261016120000_ai_reports.sql`: insert-only for anon + authenticated via RLS, readable only in the dashboard; user_id set null if the account is deleted). Without cloud/offline the report falls back to an email to support. Privacy policy updated.
- Tests added (938 total): report client (insert, failures, length limits, mailto), UI (suggestion reported → removed + sent + thanks; AI deck word reported → removed). Static schema test allows `ai_reports` (no cascade: reports outlive accounts as anonymous).

## 2026-10-16 — AI key: Off keeps it, Edit / Remove (user request)
- Off no longer deletes the key: `aiOwnKey.enabled = false` (key stays in secure storage; older settings without `enabled` count as on); choosing Google Gemini again turns AI back on without typing the key. A saved key shows masked ("AIza••••1234", `maskKey`) with **Edit key** (type a new one → Save & test → replaced only if it works; Cancel) and **Remove key** (confirm → deleted from the phone). Changing the model with a saved key saves it right away; "Test" re-checks the saved key.
- Intended test change: "Off removes the key" became "Off keeps the key; On works without typing it". Tests added (932 total): edit replaces key, remove deletes after confirm, masked key, settings with `enabled`.

## 2026-10-16 — Bug fix: "AI help is not available right now" when signed in
- Cause (checked on the user's project with the test user): signed in without a Gemini key, the app fell back to account AI and called the Edge Function `ai-assist`, which isn't deployed (404 "Requested function was not found").
- Fix: account AI is opt-in (`EXPO_PUBLIC_AI_SERVER=true`, `serverAiEnabled()`); by default AI = the user's own Gemini key, and without one the user gets "AI is off → Open Settings". Docs and `.env.example` updated. Server-AI tests enable the flag; new test: signed in without key → "AI is off", no function call.

## 2026-10-16 — "AI is off" prompt (user request)
- AI entry points are always visible now (✨ Suggest translation / examples, ✨ Add words with AI on a deck, Create a deck with AI on Starter decks, Fill with AI on a new deck). When AI isn't set up, tapping shows "AI is off — turn it on in Settings → AI assistant" with **Open Settings**, which opens Settings with the AI section expanded (`?open=ai`). `useAiGate().ensureAi()`. The new-deck card shows "Turn on AI in Settings" instead of the topic field; the AI deck screen's empty state has an Open Settings button.
- Intended test changes: the two "hidden when off" tests now check the prompt and the Settings jump; Settings tests' expo-router mock gained `useLocalSearchParams`.

## 2026-10-16 — Share links removed (user request)
- Removed from the app: "Create share link" on the Share deck screen, "Got a share link?" on Import, the `/shared/[id]` route, `features/share/link.ts` (+ its tests and strings). Sharing stays by file: WordNest (.wordnest.json), PDF, CSV. The `shared_decks` SQL migration file is kept (may already be applied; unused). Privacy policy updated (no share links).
- Intended test removals: the share-link client tests and the three share-link UI tests. 929 tests.

## 2026-10-16 — "Sync failed" after login: cause found + reason shown in the app
- Checked the user's Supabase project with the test user: pulls OK, pushing words failed with "Could not find the 'is_favorite' column of 'cards'" — the favorites SQL (`20261016100000_card_favorite.sql`) hadn't been run. Fix on the server: run it (+ `notify pgrst, 'reload schema'`).
- App: the sync status now keeps the failure message and Settings shows it under "Sync failed" (also logged). Test: offline sync shows "Network request failed".

## 2026-10-16 — Contact & feedback (user request)
- Settings → **About & feedback**: "Send feedback or report a problem" opens an email to ilyas.qb.dev@gmail.com with a subject and a footer (app version · system · language); without an email app, an alert shows the address. "Rate WordNest on Google Play" (market:// on Android, web link otherwise). The address is shown in the section. `feedbackMailto`, store URLs moved to `lib/links.ts`.
- Tests added (937 total): mailto builder, store URLs, feedback email, no-mail fallback, rate link.

## 2026-10-16 — Settings: collapsible sections (user request)
- New `CollapsibleCard` (header with icon, title, short summary and chevron; `accessibilityState.expanded`; body rendered only when open). Every Settings section uses it and starts closed: Appearance (theme · language), Account & sync (email / not signed in), AI assistant (provider / Off), Study (goal · new words), Daily reminder (time / Off), Word notifications (On · every … / Off), Tags & introduction, Pronunciation (speed), Difficult words, About (version), Developer.
- Tests: `openSection()` helper (`src/test-utils/settings.ts`) added before Settings interactions in 12 screen-test files (intended change: sections are closed by default); E2E flows 01/40/50 tap the section first. New tests (932 total): CollapsibleCard open/close/summary/defaultOpen, Settings starts closed with summaries.

## 2026-10-16 — Word notifications every few minutes (user request)
- Intervals are now in minutes: 2, 5, 7, 10, 15, 20, 30, 45 min, 1, 2, 3, 4, 6 h (`everyMinutes`; settings saved with the old `everyHours` are converted). Slots run from start hour to end hour inclusive. Pending notifications are capped (iOS 40, Android 200); when a day needs more, Settings says how many hours are planned and to open the app now and then (the plan refills on every open). `wordsPerDay` helper.
- Intended test changes: `everyHours` → `everyMinutes` in tests. Tests added (929 total): 5-minute slots, per-day count and Android cap, migration of old settings, UI labels + refill warning.

## 2026-10-16 — Bug fix: notifications couldn't be turned on in Expo Go (Android)
- Cause (user's logs): `setNotificationChannelAsync` throws in Expo Go on Android ("NotificationsChannelsProvider" is null) — a limitation of Expo Go, not of store builds.
- Fix: creating our "Study reminders" channel is best-effort; when it fails, notifications are scheduled on the phone's default channel instead of aborting. Intended test change: the "failure shown" test now simulates a permission error; a new test covers the Expo Go channel failure.
- Tests: 926 total.

## 2026-10-16 — Word notifications: visible errors + "Send a test now" (user report: "On does nothing")
- Turning on notifications (word notifications and daily reminder) swallowed errors; now a failure shows "Notifications couldn't be turned on" with the reason (and logs it). New **Send a test now** button shows a word notification ~5 s later, so users don't wait for the next hour slot. No minimum number of words.
- Tests added (925 total): test notification content + confirmation, failure alert.

## 2026-10-16 — Favorites + word notifications (user request)
- **Favorites**: migration `0005_card_favorite` (`cards.is_favorite`, upgrade test), ☆/★ button on each word in a deck (`useCardActions().toggleFavorite`, `setFavorite`), synced (mapper + Supabase `20261016100000_card_favorite.sql` — **must be run in the SQL editor, otherwise uploads of words fail**).
- **Word notifications** (Settings): On/Off (asks permission), words from ⭐ Favorites and/or chosen decks, every 1/2/3/4/6 h, active hours (from/until), summary "N notifications a day between … from N words". `reminders/wordPlan.ts` (pure): slots inside the window after now (3 days, ≤ 40 — phones cap pending notifications), shuffled rounds without repeats, seeded by the local day so re-planning doesn't reshuffle; content "💡 word" / "translation — example". `getWordPool`. Scheduled together with the daily reminder by `syncReminders` (sorted, one replace), rescheduled on changes/foreground as before. `seededRandom` added to `lib/random`.
- Tests added (923 total): slots/cap/window, no-repeat rounds, seed stability, content, settings validation, word pool (decks, favorites, union, deleted), sync (with/without daily reminder, sorted), favorite syncs between phones, migration 0004 → latest, UI (star toggle, settings flow & summary).

## 2026-10-16 — PDF redesign: flashcard style (user request)
- New look: gradient hero (indigo → violet) with decorative bubbles, framed logo, deck name, pills for "language pair · N words" and the export date; words as **flashcards in a 2-column grid** (accent bar cycling the deck colors, number badge, word + transcription, colored translation, example in a quote box, tags), cards never split across pages; dashed "Made with WordNest — free on Google Play" footer. A per-page frame was tried and dropped (Chromium print draws fixed frames badly). Checked with headless Chrome.
- Intended test change: PDF tests now count cards instead of table rows and check the per-card example block / accent colors.

## 2026-10-16 — Bug fix: PDF export in Expo Go ("Missing READ permission", "Not allowed to read file")
- Cause (from the user's Metro logs): in Expo Go, expo-print saves the PDF outside the app's scoped folders, so it can be neither copied nor shared.
- Fix: `printToFileAsync({ html, base64: true })`, then the PDF is written from base64 into our own cache as "Deck.pdf" and shared from there (works in Expo Go and store builds). Intended test change: the rename-fallback test is replaced by "PDF written into the app cache from base64".
- Tests: 906 total.

## 2026-10-16 — Bug fix: "Share as PDF" did nothing (user report)
- Errors were swallowed, so a failure looked like nothing happening. Now: if renaming the printed file fails, the PDF is shared under its original name; any other failure shows "Couldn't create the PDF" with the reason (and logs it).
- Tests added (906 total): failure alert with reason; rename failure still shares.

## 2026-10-16 — Share a deck as PDF (user request)
- Share deck → **Share as PDF**: `expo-print` renders `features/share/pdf.ts` (pure HTML builder): indigo header with the app logo, "WordNest · tagline", deck name, language pair & word count, optional description; a table with one word per row (#, word + transcription + tags, translation, example + its translation — example column only if any), header row repeated on each page, rows never split; footer "Made with WordNest — … free on Google Play" with logo, export date. Text is escaped and each cell picks its own direction (Arabic punctuation correct), left-aligned. Colors come from `palette.ts`.
- Logo embedded as base64 (`src/features/share/pdfLogo.ts`, generated by `scripts/generate-pdf-logo.js`, now part of `npm run brand`) so the PDF works offline. Checked visually with headless Chrome (3-page sample).
- Tests added (904 total): logo/name/subtitle/rows/footer, example column rule, escaping + direction, UI (PDF shared as Deck.pdf, words in order).

## 2026-10-16 — Bug fix: "Could not read this file" for a .wordnest.json (user report)
- Likely cause: files picked from other apps can arrive as `content://` URIs that the new `File` API can't open (not reproducible in tests without a device).
- Fix: `readPickedText` tries `File.text()`, then the legacy `readAsStringAsync` (handles content://), then `fetch`; strips a byte-order mark. If all fail, the Import screen shows the real reason under "Could not read this file." and logs it (Metro terminal) for diagnosis.
- Tests added (900 total): content:// + BOM file imports through the fallback; unreadable file shows the reason.

## 2026-10-15 — Bug fix: .wordnest.json files hard to import (user report)
- Symptom: the Import screen only talked about CSV and the system picker could grey out `.wordnest.json` files (Android often gives shared files a generic type).
- Fix: the picker shows all files (`*/*`) and the app checks the extension (`.csv`, `.tsv`, `.txt`, `.json`) and the content (WordNest package first, then CSV); other files get "Choose a .wordnest.json or .csv file". Texts: "Import", "Choose a file (WordNest or CSV)", help mentions both formats (EN/FR/AR).
- Tests added (898 total): picker asks for all types; unsupported file refused with a clear message.

## 2026-10-15 — New deck: "Fill with AI" (user request)
- New deck form shows an optional **✨ Fill with AI** topic field when AI is available (own Gemini key or account). With a topic, the button becomes "Create & add words with AI": the deck is created, then the AI generator opens on that deck with the topic filled in (review → Add). Without a topic it works as before. `DeckForm` takes optional `children` above the submit button; `/ai-deck` accepts `?topic=`.
- Tests added (896 total): hidden without AI; create → generator prefilled & targeting the new deck → words added to it.

## 2026-10-15 — AI decks never repeat known words (user request)
- Problem: generating the same topic twice gave the same words.
- Done: `generateDeckFromTopic` takes `exclude` (≤ 300 known words, cleaned/deduped); the prompt tells the model to avoid them, and the result drops them anyway (comparison ignores case, accents and punctuation — `normalizeTerm`). An answer whose words are all known returns an empty list ("No new words this time") instead of an error. `features/ai/repository.getKnownTerms` (words of the chosen deck, or of every deck in that language). AI deck screen: **Save to** (New deck / any existing deck, which sets the languages), "N words you already have won't be suggested again", **Generate more words** (also avoids the words already in the preview), "Add N words to “Deck”". Deck screen: **✨ Add words with AI** (opens the generator for that deck).
- Tests added (894 total): exclude validation/cap, prompt, filtering with case/accents, empty-after-filter, normalizeTerm, known terms by deck/language, UI (add to existing deck: known words sent, repeat filtered, "more" avoids preview words, saved into the deck; all-known → "No new words").

## 2026-10-15 — AI assistant: Google Gemini only, free models (user request)
- Settings → AI assistant now offers only **Google Gemini** (free tier, no card). The model list keeps only free-tier text models (Flash / Flash-Lite; Pro, image, TTS, live, embedding removed) with **`gemini-3.1-flash-lite` recommended** and listed first; it is preselected when available. A note says daily limits apply and that Google may use free-tier requests. Old saved providers (Groq, etc.) fall back to Off. The Edge Function keeps supporting other providers server-side.
- Intended test changes: own-key tests now use Gemini instead of Groq/Claude.
- Tests: free-model filter + ordering, Gemini config, UI (only free models listed, recommended marked and preselected, pick another, save).

## 2026-10-15 — Bug fix: own API key with Grok / OpenAI (user report)
- Symptoms: Grok said the default model doesn't exist; a brand-new OpenAI key said "limit reached".
- Causes: hard-coded default model names go stale; OpenAI/xAI return 429/403 with `insufficient_quota` / "no credits" for accounts without billing, which we showed as a daily limit.
- Fix: Settings → AI assistant now **loads the models the key can use** from the provider (`/models`, chat models only) and shows them as a list to pick from; one is preselected automatically (preferred, else a small/fast one). New error `noCredit` ("add credit or pick a free provider"), and the provider's own message is shown under ours; a provider rate limit no longer says "today's AI limit".
- Tests added (886 total): model listing (OpenAI-compatible + Claude, filtering, errors with code/message), model picking, `noCredit` / `invalidModel` mapping, UI (pick a model from the list, no-credit explained with the provider message).

## 2026-10-15 — Step 5.3 follow-up: AI with your own API key (user request)
- Edge Function: providers are configurable (`providers.ts`): Claude (default) or any OpenAI-compatible API (Grok, Gemini, Groq, OpenRouter…) via `AI_PROVIDER` / `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL` secrets.
- App: Settings → **AI assistant**: pick Google Gemini, Groq, OpenRouter, xAI Grok, OpenAI or Claude, paste a key, optional model, "Save & test" (a real test call; only a working key is saved). The key is kept in `expo-secure-store` (never in the DB, never synced); provider/model in settings (`aiOwnKey`). With a key, the ✨ buttons and "Create a deck with AI" work **without an account**, calling the provider directly from the phone (`createDirectAi`, shared prompts/parsing). "Off" deletes the key. New errors: `invalidKey`, `invalidModel`. Privacy policy: new section.
- Note: default model names are suggestions and editable (providers rename models).
- Tests added: provider config + calls (Claude / OpenAI-compatible / errors), own-key providers and settings validation, direct client (ok, 401/403/404/429/500, network, unreadable), UI (save & test → key only in secure storage → ✨ works without account; refused key not saved; Off deletes the key).

## 2026-10-15 — Step 5.4: Share a deck — ✅ (file sharing works now; links once the project exists)
- Done: `features/share/deckPackage.ts` (pure): `.wordnest.json` format `{ format: 'wordnest-deck', version: 1, exportedAt, deck, cards }` (words + tags; no progress/history/images), `parseDeckPackage` (refuses non-WordNest files, damaged packages and **newer versions**), file name, share id extraction. `repository.ts` (build from a deck / import as a fresh copy). `link.ts` (signed-in upload → `wordnest://shared/<id>`; download by id without an account). SQL `20261015140000_shared_decks.sql` (owner insert/delete, read only via `get_shared_deck`). UI: deck header ✈ → **Share deck** screen (WordNest file / CSV / share link + system share), Import screen recognises `.wordnest.json` files (preview → "Import as a new deck") and accepts a pasted share link, route `/shared/[id]`.
- Privacy policy (md + html) rewritten for accounts, sync, AI assist, sharing, reminders and account deletion — must be re-uploaded to GitHub Pages and the Play "Data safety" form updated before shipping a cloud-enabled build.
- Tests added (859 total): package round-trip, version field + newer/zero/string versions, not-WordNest, damaged, cleanup of words/tags/direction, file names & links; repository (friend gets a fresh copy with tags and both directions); links (create, needs sign-in, upload failure, download, missing/newer/network); UI (send file without account, friend imports the file, newer file refused, create link, paste link → preview → import, no-cloud message).

## 2026-10-15 — Step 5.3: AI assist — ✅ (code + tests; works once the function is deployed with a key)
- Done: Edge Function `supabase/functions/ai-assist/`: `logic.ts` (pure, shared with the app: request validation, prompts that treat user text as data and ask for JSON only, tolerant JSON extraction, strict result validation with dedupe/limits), `handler.ts` (auth → validate → quota → model → parse, deps injected), `index.ts` (Deno wiring: user JWT via supabase-js, `ai_take_quota` RPC, Anthropic Messages API, model `claude-haiku-5-5` overridable with `AI_MODEL`). SQL `20261015130000_ai_usage.sql` (daily counter, RLS on with no policies, security-definer `ai_take_quota`). App: `features/ai/client.ts` (functions.invoke, error mapping, re-validation), `useAi` (signed-in only), **✨ Suggest translation / Suggest examples** in the card editor (fills the form; the user saves), **Create a deck with AI** screen (`/ai-deck`, from Starter decks): topic, word count 5–30, languages → editable preview (fix / remove) → Save. Deno entry excluded from tsc/ESLint; logic/handler added to the purity rule (with streak, stats, reminder plan and sync merge, which were missing).
- Tests added (840 total): logic (3 actions, 10 refused inputs, prompts, fenced/broken JSON, each result shape incl. drop/dedupe/count), handler (ok, signed out, invalid input before quota, daily limit, model/quota failure, bad output), client (invoke + validation, invalid input, malformed answer, HTTP/network errors), UI (hidden signed out, suggest → Use → save, error message, AI deck signed-out state, generate → edit → remove → save deck).

## 2026-10-15 — Step 5.2: Two-way sync — ✅ (code + tests; two-phone check once the project exists)
- Done: local migration `0003` (tables `sync_outbox`, `sync_state`) + custom `0004` (18 SQLite triggers recording every insert/update/delete of the 6 synced tables, muted while applying server rows; existing rows queued). `features/sync/`: `merge.ts` (pure: `decide`, `canonicalTagId`, `backoffMs`), `remote.ts` (`SyncRemote` interface + Supabase implementation), `local.ts` (outbox, cursors, per-table mapping local ↔ server, tombstones), `engine.ts` (`syncOnce`: account switch → re-queue everything; pull pages by `rev`; apply in FK order; merge same-name tags; push in chunks; clear only unchanged outbox entries), `status.ts`, `hooks.ts` (`useSyncRunner` in the root layout: sign-in, foreground, 15 s after changes, Sync now, backoff), `SyncStatusRow` in the Account card. `e2e/50-sync.yaml` (manual-assisted).
- Decisions: last-write-wins uses the **change time recorded by the trigger** (not `updated_at`, which some code paths don't move and tests inject); equal time → server wins. Card progress is matched by card + direction (row ids differ per phone). Images and settings are not synced.
- Intended test change: `migrations.test.ts` "create every table" now lists `sync_outbox` and `sync_state`.
- Tests added (801 total): merge rules (new, local newer, remote newer, equal, delete vs edit both ways, unknown delete, tag id, backoff), migration 0003 → latest queues existing rows, engine with two phones + fake server (deck with words/progress/tags/history, first sign-in merge with no loss, offline queue then upload, conflicting edits, newer server edit, delete propagates, tag link removal, review-log union, same tag merged, idempotent, no echo upload, account switch), app (words from another phone appear + sync time, Sync now uploads, **works fully offline then retries**, signed out sends nothing).

## 2026-10-15 — Step 5.1: Supabase + optional sign-in — ✅ (code + tests; live check once the project exists)
- Phase 4 validated by the user on device ("sf dakchi nadi").
- Done: `@supabase/supabase-js` (public registry). `src/lib/cloudConfig.ts` reads `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`.env.example`; `.env` git-ignored); no config → offline-only, account UI hidden. `features/account/client.ts` (session in expo-sqlite localStorage, auto-refresh tied to AppState), `auth.ts` (email **code** sign-in: `signInWithOtp` + `verifyOtp`, local sign-out, delete account via `delete_my_account` RPC, error mapping), hooks `useAuth` / `useSession`. Settings → **Account & sync** card (email → code → signed in; sign out; delete with confirm).
- Supabase: `supabase/migrations/20261015120000_sync_tables.sql` — per-user mirror tables (decks, cards, card_progress keyed by card+direction, review_logs, tags without unique name, card_tags), `rev` change counter + last-write-wins trigger, RLS own-rows policy on every table, `delete_my_account()` (security definer, authenticated only). `scripts/check-rls.mjs` live check with two test users; setup steps in `docs/CLOUD.md`.
- Deviations: session stored with expo-sqlite localStorage (Expo's Supabase guide) instead of `expo-secure-store` (2 KB value limit is too small for Supabase sessions); email code instead of magic link (no deep link needed, works in Expo Go); env via `EXPO_PUBLIC_*` without `app.config.ts`.
- Test infra: `@/features/account/client` mocked to `null` in `jest.mocks.js` (cloud off by default); `src/test-utils/fakeSupabase.ts` fake client.
- Tests added (774 total): cloud config, auth error mapping, auth service (send code, invalid email, rate limit / network, verify, wrong code, sign-out clears session, delete account ok/failure), Settings account UI (hidden without config, full sign-in, errors, sign out + delete), static Supabase SQL checks (RLS on every table, owner FK cascade, delete function permissions, no secrets).

## 2026-10-15 — Bug fix: app failed to load in Expo Go (Android) after Step 4.4 — ✅
- Symptom (user, Expo Go Android): `Cannot find native module 'ExpoTopicSubscriptionModule'` from `import * as Notifications from 'expo-notifications'`, then every route "missing the required default export".
- Cause: the expo-notifications entry point also loads push-only modules (FCM topic subscription) whose native side isn't in Expo Go on Android. Jest mocks the package, so tests didn't see it.
- Fix: `src/features/reminders/expoNotifications.ts` deep-imports only the local-notification modules (schedule, cancel, permissions, handler, channel). Checked the exported Android bundle no longer contains the topic/push modules.
- Tests added (747 total): guard that no source file imports the `expo-notifications` entry point, and that every deep import exists and doesn't touch topic/push-token code.

## 2026-10-15 — Step 4.5: Onboarding — ✅ (device check at end of phase)
- Done: `/onboarding` (4 pages with dots, Skip, Back/Next): welcome + UI language, how spaced repetition works, setup (translation language Arabic/French + daily goal), "Start with 100 essential words?" (Add / Not now) → **Start learning** opens the new deck (or the Decks tab without one). `features/onboarding/repository.ts`: `shouldOpenOnboarding` (not done and no live decks — people updating with decks never see it), `completeOnboarding` (goal + starter deck + flag, one transaction), `skipOnboarding`. The Decks tab redirects to the intro while needed. Settings → "Show the introduction again" (replay: no deck added by default, finishing goes back to Settings).
- E2E: `subflows/open-app.yaml` now skips the intro when it shows (every flow uses it); new `e2e/41-onboarding.yaml`.
- Test infra: `jest.mocks.js` replaces `@/features/onboarding/launch` with `false` so existing screen tests on a fresh DB still start on Decks; onboarding tests `jest.unmock` it (documented in 03-TESTING-STRATEGY).
- Tests added (745 total): flag logic (fresh, done/skipped, existing decks, deleted decks), completion (goal, flag, 100-word French deck named in the UI language, no deck), screen (full flow → deck ready with goal 25, back + no deck, skip never again after restart, replay from Settings).

## 2026-10-15 — Step 4.4: Reminder notifications — ✅ (device check at end of phase)
- Done: `expo-notifications` (`npx expo install`, public registry; config plugin with brand color). Settings → **Daily reminder** (On/Off, hour, minute by 15). Permission is asked only when the user turns the reminder on; refused → explanation, stays off. `src/features/reminders/plan.ts` (pure): one-off reminders for the next 7 days at the chosen local time, today's skipped once the goal is met, "N words are waiting" (reviews pile up day after day), streak in today's title, otherwise an invitation to learn new words. `notifications.ts` wraps the native API (handler, Android channel "Study reminders", DATE triggers). `useReminderSync` (root layout) rebuilds the plan 1.5 s after study/settings/language changes and when the app returns to the foreground; an identical plan isn't rescheduled.
- Decision: one-off DATE notifications instead of one DAILY repeating trigger, because a repeating notification can't change its text per day or skip a day when the goal is met. Works in Expo Go (local notifications are still supported there).
- Fixed a flaky assertion in the 4.3 stats repository test (it sorted random UUIDs).
- Known: `expo-doctor` reports newer patch versions of expo / expo-router / expo-linking (upstream releases, not changed in this step).
- Tests added (733 total): plan (today / tomorrow / goal met / piling up / streak only today / same local time across month end and clock changes), content texts, sync (off → cancel, schedule with text + channel, skip today after goal, no permission, identical plan), settings (defaults & invalid times), screen (permission only on turning on, refused → alert & off, time steppers).

## 2026-10-15 — Step 4.3: Statistics screen — ✅ (device check at end of phase)
- Done: `src/features/stats/stats.ts` (pure): `cardStatus` / `statusTotals` (per word, across directions), `accuracy` / `accuracyByDeck`, `reviewsPerDay` (30 days), `heatmap` (13 weeks × 7 days, levels 0–4 by quarter of the busiest day), `forecast` (14 days, overdue → today). `repository.getStatsData(db, deckId?)` + `listStatsDecks`. Stats tab: deck filter chips (All + decks with words), daily goal card (All only), words by status (stacked bar + legend), activity bars + heatmap, accuracy (last 30 days + per deck), coming reviews bars, hardest words (most lapses, top 10). Empty state for a new user. Charts are plain Views (no SVG dependency).
- Theme: new tokens `colors.heat[0..4]` (light/dark) and `sizes.chartHeight` / `sizes.heatCell`; palette `indigo200`, `indigo800`. `addDays` added to `features/streak`.
- Decisions: **mastered** = every studied direction in review with an interval ≥ 21 days; "learning" = anything started but not mastered. Answers of deleted words stay in activity/accuracy (it's the user's history); totals, forecast and hardest words use live words in directions the deck studies.
- Tests added (716 total): status rules, totals per word, accuracy & per deck, last days, golden per-day activity, golden heatmap levels, forecast (overdue, today, window, time zone), repository (all vs deck, deleted words & switched-off directions, empty), screen (empty state, values for all decks, deck filter).

## 2026-10-15 — Step 4.2: Daily goal & streak — ✅ (device check at end of phase)
- Done: `src/features/streak/streak.ts` (pure): local day keys with an injectable time-zone offset, calendar `previousDay` (DST-safe), answers per day, `computeDailyProgress` (today / goal / remaining / current & longest streak). `repository.getDailyProgress` (all review logs + `dailyGoal` setting), hooks `useDailyProgress`, `useGoalCelebration`. **DailyGoalCard** ("12 / 20 today", progress bar, 🔥 streak, best) at the top of the Decks list and on the session summary. Snackbar "🎉 Daily goal reached! 🔥 N-day streak" the moment the goal is reached during a session (only if it wasn't already met). E2E `e2e/40-streak-goal.yaml`.
- Decision: a day counts for the streak when **the daily goal was reached** that day (current goal; one answer = one review log, so Match pairs count each). Today not done yet keeps yesterday's streak. Days follow the device's current time zone (after travelling, days are recomputed as the user lives them now).
- Gotcha: Jest runs in the machine time zone, not UTC (`process.env.TZ` in jest.setup is applied too late) → time-zone tests inject offsets instead of changing TZ.
- Tests added (692 total): 22 streak unit tests (day keys, month/leap/year boundaries, consecutive, gap, below-goal day, today-not-done, longest across months, DST spring/fall in Paris, travelling to Tokyo), repository, UI (Decks tab widget, celebration at the 5th answer + streak 2 + summary card, no celebration when already met).

## 2026-10-15 — Step 4.1: Settings screen — ✅ (device check at end of phase)
- Done: new settings `language` (System / English / Français / العربية), `dailyGoal` (answers per day, 5–500 by 5, default 20, used by 4.2) and `newCardsPerDay` (0–200 by 5, default 20). Settings screen: language chips under Appearance (switches immediately; Arabic ↔ Latin shows "Restart needed" because the RTL layout only changes after a restart), new **Study** card with both steppers. `switchLanguage` / `languageFor` in `src/i18n`; `PersistedLanguage` in the root layout applies the stored language before the first screen. `Stepper` got a `step` prop. Theme, TTS and About already existed (0.3 / 2.5 / 6.3).
- Decision: "new words per day" is one app-wide value: changing it updates every deck (`setNewCardsPerDayForAllDecks`) and new decks start with it (no per-deck editor yet).
- Phase 3 validated by the user ("ok doz l phase 4").
- Tests added (670 total): settings defaults / round-trip / 9 invalid stored values, new-deck default + all-decks update limiting today's new cards, `languageFor`, Stepper step & bounds, screen (goal +10, new words −5 updates decks, French immediately + persists after restart, Arabic asks for restart + forceRTL, no prompt between LTR languages).

## 2026-10-15 — Step 3.6: Bulk actions — ✅ (device check at end of phase)
- Done: long-press a word in a deck → selection mode (checkboxes, tap toggles, Select all / Cancel, Add button hidden). `BulkActionBar`: **Move** to another deck (keeps progress, history, tags; adds missing progress rows when the target studies both directions), **Tag** (adds one tag to all, keeps existing ones), **Reset progress** (confirm; cards become new, review history kept), **Delete** (soft delete) with an **Undo** snackbar. New `Snackbar` component (auto-hide 5 s, timer not restarted by re-renders). `src/features/bulk/{repository,hooks}.ts`.
- Tests added (648 total): bulk repository (move keeps progress + creates target rows, empty selection, delete/restore, reset keeps logs, add tag once/case-insensitive), Snackbar (auto-hide, action, stable timer), UI (selection toggle/select all/cancel, move, tag, reset confirm, delete + Undo + auto-hide, no other deck message).

## 2026-10-15 — Step 3.5: Starter decks — ✅ (device check at end of phase)
- Done: three original decks (English terms, Arabic + French translations, tags): **100 essential words**, **50 everyday verbs**, **39 travel phrases** — `src/features/starter/data/*.json`. `decks.ts` (registry, `starterItems`, `localized`, `uniqueDeckName`), `repository.ts` (`addStarterDeck` through the CSV import pipeline, named in the UI language; adding again creates "Name (2)"; `addedStarterIds`). Screen `/starter` (translation language chips, description, word count, preview, Add / "Already in your decks · Add a copy"), opened from the empty Decks tab and from the Decks list footer; adding opens the new deck.
- Deviation: data lives in `src/features/starter/data/` instead of `assets/starter-decks/` (Jest maps `@/` to `src/` only; same reason as the About icon).
- Tests added (634 total): content validation for every deck (3 languages for titles/descriptions, valid languages, ≥ 30 cards, no blank fields, tags, no duplicate terms, Arabic script), helpers, repository (UI-language name, translations, tags, numbered copy, added detection), UI (add from empty Decks → deck opens with 100 cards in French, added state + copy, list footer entry).

## 2026-10-15 — Step 3.4: CSV import / export — ✅ (device check at end of phase)
- Done: `papaparse`, `expo-document-picker`, `expo-sharing`. Pure `import-export/csv.ts`: `parseCsv` (BOM, `,` `;` tab `|`, quotes/newlines, blank lines), `guessMapping` (EN/FR/AR header names, else columns 1–2), `buildImport` (per-row errors with line numbers, tags split on `,;|`), `exportCsv` (header + quoting + UTF-8 BOM for Excel/Arabic), `exportFileName`. Repository: `importCards` / `importIntoNewDeck` (one transaction, all or nothing), duplicate handling skip/keep (deck + within-file), `countDuplicates`, `getExportCards`. `files.ts`: pick file → text, write CSV to cache → share sheet. Import screen `/import` (`?deckId` or new deck with name + languages): header yes/no, column mapping per field, preview (10 rows), ready/errors/duplicates counts, import, summary. Buttons: deck header (import, export), Decks tab (import into new deck). Jest mocks for document picker / sharing; in-memory fs supports write/text.
- Tests added (609 total): parser (delimiters, quoting, BOM, Arabic, blank/empty), mapping (EN/FR/AR, fallback), build (errors, tags), export (BOM/header/quotes, **round-trip**, file names), repository (tags, skip/keep, **atomic rollback** via a failing step, new deck rollback, export order), UI (import into deck with header detection/preview/errors/duplicates/tags, remap + keep duplicates, empty/canceled file, import into new deck, export content & share, nothing to export). E2E `30-import-export.yaml` (screens only).

## 2026-10-15 — Step 3.3: Search, filter, sort — ✅ (device check at end of phase)
- Done: `lib/text.foldForSearch` (case, accents, Arabic tashkeel/tatweel). Pure `features/search/query.ts` (`matchesQuery` over term/translation/transcription/example/example translation/notes, `overallStatus` new / learning / mastered across enabled directions, `filterCards` with status, tag, text and sorts newest / A–Z / due / hardest; rowid tiebreak). `loadSearchableCards` (live cards + enabled-direction progress + tag ids + deck name/lang; filtering in JS because SQLite can't fold accents/tashkeel). Hooks `useFilteredCards`, `useDebouncedValue` (250 ms). Deck screen rebuilt around one FlatList (header, study, `CardFilterBar` in `ListHeaderComponent`; "No words match"). Global search screen `/search` (🔍 on the Decks tab), results show the deck name and open the card editor.
- Deviation: kept React Native's virtualized `FlatList` instead of adding FlashList — the 5,000-card query + filter runs well under budget in tests.
- Tests added (≈580 total): fold, query (fields, accents, Arabic, status boundaries incl. 20/21 days and mixed directions, sorts, combined filters, no mutation), repository (enabled directions only, deleted excluded, tags, **5,000 cards < 1.5 s**), UI (debounced search, count, no results, clear, mastered filter, A–Z, global search across decks incl. Arabic, open card, no results).

## 2026-10-15 — Step 3.2: Tags — ✅ (device check at end of phase)
- Done: `features/tags/repository.ts` (clean names, case-insensitive uniqueness via `getOrCreateTag`, rename with duplicate/empty checks, color, delete keeps cards, `setCardTags` in a transaction, per-card / per-deck tag queries, live counts), hooks, `TagInput` (removable pills, Enter or comma adds, autocomplete suggestions reusing existing spelling). Card create/update take tag names (one transaction); "Save & add another" keeps the tags. Card rows show `#tags`. Deck screen: "Study only" chips (All + deck tags) filter the count and pass `tagId` to `/study`; `StudyScope.tagId` filters due and new cards (`exists (select … card_tags …)`). Manage tags screen (`/tags`, from Settings): rename, color, delete with confirm, empty state. EN/FR/AR strings (Arabic plurals).
- Gotcha: drizzle `exists(sql\`select…\`)` emitted `exists select…` (no parentheses) → wrote the condition as raw SQL.
- Tests added (≈555 total): repository (names, uniqueness, replace/dedupe, counts, per deck, rename rules, delete keeps cards, study queue by tag), UI (Enter/comma, kept tags, suggestions, row tags, edit loads tags, study only a tag, hidden filter without tags, manage screen rename/duplicate/delete, empty state).

## 2026-10-15 — Step 3.1: Rich card fields + picture — ✅ (device check at end of phase)
- Done: migration **0002** `cards.example_translation` (+ upgrade test 0001 → latest). Card input: transcription (≤ 200), example translation (≤ 1000), picture. `features/cards/images.ts` (`pickCardImage` camera/gallery with permission handling, resize ≤ 1024 px, JPEG 0.7, copy into documents; `deleteCardImage`; `cleanupOrphanImages`) + pure `imageFiles.ts`; `listReferencedImages` (soft-deleted cards included, for undo); `useImageCleanup` on startup; old picture deleted when replaced/removed. UI: `PicturePicker` (preview, Take photo, Gallery, Remove, camera-denied alert), `CardExtras` (picture, transcription, example + translation) on the flashcard back and in choice / write / listen feedback. expo-image-picker plugin with permission texts and **no microphone** (RECORD_AUDIO removed); privacy policy updated (camera & photos section) — **HTML must be re-uploaded to GitHub Pages**. Jest mocks for picker, manipulator and an in-memory file system (`jest.mocks.js`).
- Intended changes: flashcard example testID `card-back-example` → `card-extras-example` (study test updated); `normalizeCardInput` returns the new fields (validation test updated).
- Tests added (537 total): migration, validation, repository (new fields, referenced images), image helpers + service (cancel, camera denied, gallery without permission, resize only when wide, storage path, delete, orphan cleanup), UI (save all fields + picture, cancel, camera denied, remove deletes the file, extras on flashcard back and write feedback), app.json guard (no microphone).

## 2026-10-15 — Phase 2 validated, Phase 3 starts
- User validated all of Phase 2 on device and installed WordNest from Google Play internal testing. Phase 3 is done like Phase 2: each step closed with `verify` green + commit, device check of the whole phase at the end (per-step checklist).
- Baseline: first `verify` after a restart had 2 timeouts (cold Babel/React Compiler cache, tests > 5 s); green twice on rerun. Jest `testTimeout` raised to 15 s.

## 2026-10-14 — First successful production build ✅
- EAS build `921bb88f` (version 1.0.0, versionCode 6) finished after the lockfile fix: install 22 s, Gradle release build, signed AAB. Downloaded to the user's `~/Downloads/WordNest-1.0.0-vc6.aab` for upload to Play Console → Internal testing.

## 2026-10-14 — Store screenshots
- From the user's 15 phone screenshots (720×1600, 9:20 — not accepted by Play, which needs 9:16), picked 8 (flashcard, multiple choice, write, listening, match, summary, mode picker, new deck); raw copies in `assets/store/screenshots/raw/`. `scripts/generate-store-screenshots.js` (`npm run store:screenshots`) frames each on a 1080×1920 brand-gradient canvas with a caption. Test checks count 2–8, 9:16, 320–3840 px, < 8 MB.

## 2026-10-14 — First EAS builds failed (install phase)
- Two `production` builds failed in "Install dependencies": `npm ci --include=dev` → `npm error Exit handler never called!` (npm bug). `npm ci` works locally (Node 22.20 / npm 10.9.3; EAS: Node 22.23.1). Only dev tools have install scripts (esbuild ×3 via drizzle-kit, unrs-resolver via ESLint); no app dependency has one.
- 1st/2nd attempts (didn't fix it): skip install scripts; disable the EAS npm cache; pin Node 22.20.0. Added an `eas-build-on-error` hook printing npm's debug log.
- **Root cause (found via that log): 614 `package-lock.json` entries resolved from a private registry** (`monitor.navimarsystems.com`, from the machine's global `~/.npmrc`); EAS timed out downloading them. Fix: rewrote them to `registry.npmjs.org` (verified with a clean `npm ci --userconfig /dev/null` + empty cache: 1133 packages), reverted the unneeded `eas.json` workarounds (kept Node pin + hook), and added a lockfile test that rejects any non-npmjs `resolved` URL.

## 2026-10-14 — Package name changed
- Play Console said `com.wordnest.app` is already used by another app. New package chosen by the user: **`com.ilyasqb.wordnest`** (Android package + iOS bundle id). No build had been uploaded yet, so nothing else changes.

## 2026-10-14 — Release setup (user request, part of Step 6.4 done early)
- Done: Android package **`com.wordnest.app`** (chosen by the user — then rejected by Play Console as already taken; replaced by **`com.ilyasqb.wordnest`**, see below) and iOS bundle id; `eas.json` with `preview` (APK, internal) and `production` (AAB, auto-increment `versionCode`, remote app version) build profiles and a `submit` profile (internal track, draft); `docs/RELEASE.md` (step-by-step EAS + Play Console); `docs/privacy-policy.md` (offline app, no data collected). expo-doctor 21/21; test guards package + profiles.
- Pending (needs the user): Expo account + `eas login` / `eas init`, first `preview` build to test, then `production` AAB upload; host the privacy policy. User already has a Google Play Developer account.
- Privacy policy published by the user on GitHub Pages: https://ilyasilyasm2024.github.io/wordnest-privacy/ (verified reachable); linked in Settings → About (`src/lib/links.ts`), test added.
- Store kit added: `docs/store/` — privacy policy (contact **ilyas.qb.dev@gmail.com**, chosen by the user) as Markdown + standalone HTML page, `listing-en.md` (title 26/30, short 79/80, full description of shipped features only, release notes), `PLAY-CONSOLE.md` (privacy page on Google Sites, screenshots list, every App content answer, internal testing tonight, closed-test rule before production). Brand script now also renders `assets/store/play-icon-512.png` and `feature-graphic.png` (1024×500, Noto Sans).

## 2026-10-14 — Branding: WordNest (user request, part of Step 6.3 done early)
- Name chosen with the user: **WordNest** (English, meaningful for everyone). Logo designed with the user's pick: two stacked flashcards + "W" + a small amber "nest" arc, indigo → violet gradient.
- Done: `scripts/generate-brand.js` (`npm run brand`, renders SVG with `@resvg/resvg-js` dev dependency) → `icon.png`, Android adaptive foreground/background/monochrome, `splash-icon.png`, `favicon.png` (+ SVG sources in `assets/brand/`). `app.json`: name/slug/scheme `wordnest`, iOS icon PNG (old `assets/expo.icon` removed), splash on brand indigo (dark: deep indigo), adaptive background color. Settings → About card (logo, name, tagline, version). DB file name kept as `kalimat.db` (renaming would lose data).
- Tests added (511 total): branding guard (name, every image in app.json exists, PNG sizes, SVG sources), About card. Icon layers checked visually and by alpha (monochrome cut-out).
- Pending: user device check (Expo Go shows the splash and name from app.json; the home-screen icon only changes in a real build — Phase 6.4).

## 2026-10-14 — Step 2.6: Match pairs — ✅ (Phase 2 code complete; device check pending)
- Done: pure `modes/match.ts` (`createMatchBoard`, `matchReducer` select/toggle/match/mismatch counting both cards, duplicate-answer safe, `isBoardComplete`, `matchRatings`: 0 mistakes → good/easy by speed, 1 → hard, 2+ → again, fillers unrated). Session `answerItem` (answer any queued item; `answerCurrent` now delegates to it). Study hook refactored (`record`, `upcoming(n)`, `answerBatch`). `MatchMode` (two columns, selected/wrong/matched tile states, progress "x / y pairs", "Well done!" + Continue → next board). Board of up to 6 queue items (progress id as identity, works with both directions), filled to 4 with unscored pool pairs. Match enabled (min 4 cards).
- Tests added (506 total): match board/reducer/ratings, `answerItem`; UI (6-pair board, solve → 6 match logs → next boards → summary, wrong pair → both Hard, small board filled with unscored pairs, min 4 cards). E2E 20 extended with match.

## 2026-10-14 — Step 2.5: Text-to-speech + Listening — ✅ (device check at end of phase)
- Done: `expo-speech` (bundled in Expo Go). `lib/speechLanguage.ts` (deck language → BCP 47, voice matching, rates slow/normal/fast, slow replay 0.5). `features/tts/speak.ts` (`speak` stops current speech, `hasVoiceFor` tolerant of devices listing no voices). `SpeakButton` (explains "No voice available" with the language name). Speaker buttons on flashcards (prompt + answer, in their languages), card editor (term), card rows. Settings → Pronunciation: speed chips + auto-play on/off (`ttsRate`, `ttsAutoPlay`); auto-play reads the prompt when a flashcard appears. Write UI extracted into `TypeAnswer` (shared); **ListenMode** (plays the term on arrival, Replay, Slow = hint, type what you heard). Listen enabled. Jest mock for expo-speech.
- Tests added (492 total): language mapping, speak/voices (errors, blank, fallbacks), TTS settings, UI (prompt/answer languages, speed from Settings, auto-play on/off, no-voice alert, editor & row buttons), Listening (auto-play + replay + correct → easy, slow → hard, wrong shows word). Write tests unchanged and green after the refactor. E2E 20 extended with listening.

## 2026-10-14 — Step 2.4: Reverse direction — ✅ (device check at end of phase)
- Done: migration **0001** `decks.study_direction` (forward / reverse / both, default forward). Deck form: direction chips ("English → French", "French → English", "Both ways") + hint. `directionsFor`, `createCard` creates rows for enabled directions, `ensureProgressRows` (idempotent backfill) called by `updateDeck`. Study queries only consider enabled directions (`liveCardAndDeck` filter); disabled directions keep rows/history. `cardSides` (recognition vs production) used by flashcards, multiple choice (options in the answer side) and write ("Type the translation" in reverse). `ModeProps` now carry `direction`, `sourceLang`, `targetLang`; study hook exposes the card's deck. Choice logic made side-agnostic (`{ id, text }`).
- Tests added (475 total): **upgrade test 0000 → latest keeps decks/cards/progress** (new helpers `createTestDbAtMigration`, `migrateToLatest`), sides, directions repo (defaults, rows per direction, idempotent backfill, switch-off keeps history, independent scheduling, update keeps direction), UI (form chips → 8 cards to study, reverse flashcard/choice/write, both directions logged separately). Navigation test now derives the schema version from the journal.

## 2026-10-14 — Step 2.3: Write the word — ✅ (device check at end of phase)
- Done: pure `modes/checkAnswer.ts` — `normalizeAnswer` (case, spaces, punctuation → space, apostrophes dropped, Arabic tashkeel/tatweel ignored), `checkAnswer` (alternatives split by , / ;, verdict correct / almost [accents only, or 1 typo in 5+ letters] / wrong), `levenshtein`, `diffAgainst` (letters right/missed), `nextHint`. `WriteMode` (prompt = translation, type the term; Hint reveals the next letter; Check; feedback with spelling diff and "You wrote"; Continue → `toRating` with almost/usedHint). `AnswerDiff` component. Write enabled in the registry.
- Tests added (460 total): normalization, verdicts (case/space/punctuation/apostrophe/tashkeel, alternatives, accents, typo boundaries, empty), helpers; UI (correct → easy, typo → hard + diff, wrong → again + locked input, hints → hard, alternatives + full session, picker enabled). E2E 20 extended with write.

## 2026-10-14 — Workflow change (user request)
- The user asked to implement the rest of Phase 2 (2.3–2.6) in one go and test every part at the end. Each step is still closed with `verify` green + a commit; device validation happens once for the whole phase with a per-step checklist.

## 2026-10-14 — Step 2.2b: Difficult words (user request) — ✅
- Why: user asked what happens to words they get wrong. SM-2 already lowers ease and re-queues, but nothing was visible. Design agreed with the user: 3 badge levels, configurable mistakes & days, exit after N correct in a row, summary of mistakes, multiple choice max Good.
- Done: pure `difficulty.ts` (`difficultyLevel` from rating history, `capForDifficulty`, `isValidDifficultySettings`, defaults 2/4/7 mistakes · 7/3/1 days · exit streak 3); `RATING_CEILING` (choice → Good); session tracks mistakes per card + `summarize().missed`; repo `getCardRatings`, `getDifficultyLevels`, `getCardNextDue`; `answer()` applies the cap before saving; `difficulty` setting; `useSetting` hook; `Stepper` component; `DifficultyBadge`; theme tokens `difficulty[0..2]` (+ palette orange400/700) with contrast tests; summary "Words to work on" (term, mistakes, badge, next review); badges on deck card rows; Settings → "Difficult words" card (bounded steppers keep thresholds increasing, reset to defaults).
- Intended behaviour change: multiple choice instant answers now rate Good (choice UI test and rating test updated).
- Tests added (436 total): difficulty levels/streak/re-entry/custom, cap, validation, choice ceiling, session missed ordering, repo queries, difficulty setting, UI (summary missed list, perfect session, Very difficult capped to 1 day, deck badges, settings bounds/persist/reset, badges follow settings).
- Validated: user got the app running again (Metro cache/connection issue, not code — the Android bundle built fine) and asked to continue.

## 2026-10-14 — Step 2.2: Multiple choice — ✅
- Done: `lib/random.ts` (`shuffle`, shared `Rng` type), `modes/choice.ts` (`pickDistractors`: never the answer or a normalized duplicate, unique, same length class first, deterministic; `buildChoiceOptions`), `ChoiceMode` (term + 4 options, green/red feedback, right answer shown, Continue → `toRating`), choice enabled in the registry (min 4 cards), modes get the scope `pool` (`listCardsInScope` / `useScopeCards`). Text colors `onSuccess` / `onDanger` (contrast-tested pairs).
- Tests added (≈390 total): shuffle, distractors (exclusion, normalization, length preference, tiny pool, determinism), options (one correct, 4 distinct, varied position), UI (picker min-cards reason, pick & start, options, correct → easy & moves on, wrong → again + comes back, full session to summary). Updated the 2.1 picker test (choice no longer "Coming soon"). E2E `20-study-modes.yaml` started (choice).
- Validated with 2.2b.

## 2026-10-14 — Step 2.1: Mode picker + answer→rating — ✅
- Done: `modes/rating.ts` (`toRating`, per-mode thresholds), `modes/registry.ts` (modes, availability, `resolveMode`), `modes/types.ts` (`ModeProps`), `FlashcardMode` (flashcard UI moved out of the study screen), `ModeView`. `ModePicker` (horizontal cards: icon, title, description or "Coming soon" / "Needs at least N cards") on the deck screen and the Review tab. `lastStudyModes` setting (per deck + `__all__`) with validation; `useLastStudyMode`. `/study?mode=` (validated, falls back to flashcards); review logs store the real mode. `countCards` / `useCardCount`. Pure modules added to the purity lint rule.
- Tests added (370 total): toRating table + boundaries, registry (matches schema, availability reasons, fallback), lastStudyModes setting (round-trip, invalid entries), countCards, UI (picker states, chosen mode persisted + logged, fallback for unusable remembered/requested mode, picker on Review tab).
- Validated by user on device.

## 2026-10-14 — Step 1.6: Due counts on Decks & Review tab — ✅ (Phase 1 complete)
- Done: `getStudyCountsByDeck` / `getTotalStudyCounts` (due reviews + new allowed today; `due + new` = queue size), hooks `useStudyCountsByDeck`, `useTotalStudyCounts`, `useStudyCount(scope, at)`; `lib/useFocusNow.ts` (time refreshed on screen focus) used by Decks, deck screen and Review tab. Deck rows show "N new" / "N due" / "Up to date". Review tab: today's total, new / to-review breakdown, **Study all** (`/study`, all decks with per-deck limits), "All done for today 🎉". Removed unused `review.empty*` strings.
- Intended behaviour change: the Review tab empty text is now "All done for today 🎉" (navigation test updated).
- Tests added (342 total): counts per deck incl. invariant `due + new = queue length`, introduced-today & deleted decks, totals; UI: deck badges (new → up to date after studying, daily limit), Review tab (all done, totals across decks, Study all → summary → all done), **refresh after 5 days via tab switch** (system time travel). E2E 12 extended with the Review tab check.
- User feedback: "All done for today" didn't tell whether the app works. Added `getStudyOutlook` (total cards, next future due date, new cards over today's limit) + `useStudyOutlook`; Review tab now shows **"No cards yet" + Go to decks** for an empty app, and under "All done": **"Next review in 4d"** and **"N new cards waiting for tomorrow"**. `EmptyState` accepts children. Tests: outlook repo (empty, next due/waiting, deleted), Review UI (no cards → decks, all done details). 346 tests.
- Validated by user on device.

## 2026-10-14 — Step 1.5: Flashcard study screen — ✅
- Done: `src/app/study.tsx` (header with close + remaining new/review, flip card, "Show answer", 4 rating buttons with interval labels, summary, "nothing to study" state). `features/study/hooks.ts` (`useStudySession`: queue built once on open, every answer → `schedule` (fuzz via Math.random) + `saveReview` + notify; `useStudyCount`). Components `FlipCard` (Animated 3D flip, back = translation + example), `RatingButtons` (theme `rating`/`onRating` colors, i18n units), `SessionSummary` (cards, accuracy, time). Deck screen: "Study" button + "N cards to study" (disabled when 0). `lib/format.ts` (`formatDuration`, `formatPercent`). Study strings in EN/FR/AR (Arabic plurals).
- Deviation: route is `/study?deckId=…` instead of `deck/[deckId]/study`, so Step 1.6's "Study all due" reuses it without a deck.
- Tests added (335 total): formatters; study screen via router (start from deck with count, front/back reveal, interval labels 1m/6m/10m/4d, "again" comes back, summary + saved logs/states, back to deck → nothing to study, resume after leaving, daily new limit, empty state). E2E `12-study-flashcard.yaml` written.
- Validated by user on device. Note: the user first thought the summary never appeared — with Good/Hard/Again, learning-step cards come back within the 20-min learn-ahead window, so the session lasts until each new card got "Good" twice (or "Easy"). Working as designed; possible UX tweak to revisit later (e.g. explain re-queue, or let Good on the last step leave).

## 2026-10-14 — Step 1.4: Study session engine — ✅
- Done: pure `session/session.ts` (`buildQueue`, `createSession`, `currentItem`, `answerCurrent` with learn-ahead re-queue, `remainingCounts`, `summarize`), `lib/dates.ts` (`startOfLocalDay`), `study/repository.ts` (`getDueItems`, `getNewItems`, `countIntroducedToday`, `remainingNewToday`, `getStudyQueue` per-deck limits for "all decks", `getSchedulingState`, atomic `saveReview`). Jest runs with `TZ=UTC`. Session/dates added to the purity lint rule.
- Tests added (313 total, study coverage 100% lines): queue order/limits/dupes, re-queue gap & boundary, learning steps through a session, no mutation, summary; due query (≤ now, no new, deleted, scope), new order & limit, introduced-today incl. midnight boundary, per-deck limits, saveReview update + log, rollback on failure, next-due behaviour.
- Validation: pure logic + queries → validated by tests (per plan).

## 2026-10-14 — Step 1.3: SM-2 scheduler — ✅
- Done: `src/features/study/scheduler/` — `config.ts` (all parameters), `types.ts`, `sm2.ts` (`newSchedulingState`, `schedule`, `reviewIntervals` keeping hard < good < easy, seeded/optional fuzz, `previewIntervals`), `status.ts` (`cardStatus`: new / learning / mastered at 21 days), `format.ts` (`formatInterval` → value + unit for labels). ESLint purity rule for pure modules (verified with a probe: runtime `drizzle-orm` import rejected, `import type` allowed).
- Tests added (287 total, scheduler coverage 100%): every rating from new / learning / review / relearning, ease floor & deltas, cap, monotonic growth, lapse counting, fuzz bounds/determinism/spread/off for short intervals, preview = schedule, no mutation, formatter boundaries, status boundaries, **golden 10-review history**.
- Note: the golden table's last value was first written wrong by hand (7); recomputed: I=2, E=2.15 → easy = max(5, round(5.59)) = 6 — the code was right.
- Validation: pure logic, nothing user-visible → validated by tests (per plan).

## 2026-10-14 — Step 1.2: Cards CRUD — ✅
- Done: `features/cards/` — pure `validation.ts` (term/translation required ≤ 200, example/notes ≤ 1000, normalize), `repository.ts` (list newest-first, get, **create card + forward progress row (new, due now) in one transaction**, update, soft delete, `findDuplicate` case/space-insensitive), `hooks.ts`, `CardForm` ("Save & add another" clears + refocuses + "“x” added" message; non-blocking duplicate warning; field labels show deck languages), `CardRow`. Screens: deck detail `deck/[deckId]` (title, languages · count, edit button, cards list, empty state, Add card), `card/new` (modal), `card/[cardId]` (edit + delete). `lib/text.ts`. TextField gained `warning` + `ref`. New theme token `text.warning` (amber on white was unreadable) with contrast tests.
- Intended behaviour change: tapping a deck now opens the deck screen (Edit moved to its header) — the 1.1 rename test was updated accordingly. Deleting a deck returns to the decks list (`useGoHome`).
- Tests added (227 total): text utils, card validation, cards repository (progress row, transaction rollback, order, soft delete & deck count, deleted deck, duplicates), same-millisecond ordering for decks & cards, card screens via router (open deck, labels, add, save & add another ×3, errors, duplicate warning, edit, delete, count on list, deck delete → list, card of other deck → not found). E2E `11-card-crud.yaml` written; flow guard understands derived IDs (`${testID}-action`).
- Bugs found by tests & fixed: newest-first order was random within the same millisecond → `rowid` tiebreak; card editor opened without history fell back to the decks list → now falls back to its deck.
- **Bug reported by user (Android, Expo Go): after adding a card, nothing on the deck screen responded to taps (cards, Add card) until leaving and re-entering the deck.** Not reproducible in Jest (2 regression tests for the exact flows pass) → native-only.
  - 1st attempt (didn't fix it): forms presented as plain push on Android instead of native modal + keyboard dismissed before going back. Kept (harmless, consistent).
  - Root cause: react-native-screens 4.19–4.26 Android bug (issue 4289): the keyboard resizing the window while the deck screen is covered triggers the "reset screen shadow state" feature, which breaks touch hit-testing on the covered screen until remount. Fix: `src/lib/screensWorkarounds.ts` sets `featureFlags.experiment.androidResetScreenShadowStateOnOrientationChangeEnabled = false`, imported first in the root layout (it's a JS→native prop, so it works in Expo Go). Tests check the flag and the import order. **Remove when rn-screens ships PR 4760.** ✅ Confirmed fixed on the user's Android device.
- Validated by user on device.

## 2026-10-14 — Step 1.1: Decks CRUD — ✅
- Done: `features/decks/` — pure `validation.ts` (required, max 60 after trim, source ≠ target, normalize), `repository.ts` (list newest-first with live card count, get, create, update, soft delete deck + its cards in a transaction), `hooks.ts` (`useDecks`, `useDeck`, `useDeckActions`), `color.ts`, components `DeckForm`, `DeckRow`, `LanguagePicker` (12 languages), `ColorPicker`. Screens: Decks tab (list / empty state with "Create deck" / header "+"), `deck/new` (modal), `deck/[deckId]/edit` (save + delete with confirm). Infra: `notifyChanged` + `useDbQuery` live queries, `useGoBack`, `lib/languages.ts`, `jest.setup.ts` (expo-crypto UUID), `Screen.headerRight`. i18n: deck + language strings in EN/FR/AR with plurals (Arabic 6 forms); locale parity test is now plural-aware.
- Tests added (178 total): validation (boundaries), repository (create/list order & counts/update/soft delete/cascade to cards/no zombie update), deck color fallback, `useDbQuery` invalidation, route-map completeness, `newId`, screen flows via the real router (empty state, create ×2, validation errors + live clearing, plural count, rename + color, delete confirm/cancel, deep-link save, not-found, persists after restart). E2E `10-deck-crud.yaml` written; flow guard supports numeric template IDs.
- Bug found by tests & fixed: saving/deleting on a screen opened without history crashed on `router.back()` → `useGoBack()`.
- Known gaps: tapping a deck opens Edit until 1.2 adds the detail screen.
- **Bug reported by user on device: new deck didn't appear in the list.** Root cause: the React Compiler (enabled in the app bundle) dropped `version` from `useDbQuery`'s memo deps because the body only did `void version`; Jest didn't run the compiler, so tests passed. Fix: (1) `babel.config.js` runs `babel-plugin-react-compiler` in tests — reproduced 4 failing tests first; (2) `useDbQuery` passes `version` as a real argument to `runQuery` → green; verified the compiled Android bundle now checks `version`.
- Validated by user on device after the fix.

## 2026-10-14 — Step 0.5: E2E harness — ✅ (Phase 0 complete)
- Done: Maestro flows for Expo Go (`appId: host.exp.exponent`, `openLink exp://127.0.0.1:8081` + `adb reverse`): `e2e/00-smoke.yaml`, `e2e/01-theme-persists.yaml`, shared `e2e/subflows/open-app.yaml` (dismisses Expo Go's first-run dev-menu intro). `e2e/README.md` with setup/run/writing rules. `npm run e2e` = `maestro test e2e/`.
- Tests added (131 total): `scripts/__tests__/e2e-flows.test.js` — flow guard (appId, subflows exist, testIDs exist in src incl. template IDs) + self-check.
- Decisions: no emulator / adb on this machine, so flows were **not executed**; per plan the step is closed as "documented, run manually" and the flow guard keeps them in sync with the code. Maestro not installed (needs a device to be useful).
- Next: Phase 1, Step 1.1 (Decks CRUD).

## 2026-10-14 — Step 0.4: Database + persisted theme — ✅
- Done: `expo-sqlite` + Drizzle ORM 0.45 (drizzle-kit 0.31). `src/db/schema.ts` with the full v1 model (decks, cards, card_progress [unique card+direction], review_logs, tags, card_tags, settings; UUID text ids, ms timestamps, soft delete). First migration `0000_init`. `DatabaseGate` (open DB, `PRAGMA foreign_keys`/WAL, `useMigrations`, splash until ready, error fallback), `DbProvider`/`useDb`, `AppDatabase` type shared by app & tests, `getSchemaVersion`. `features/settings/repository.ts` (typed keys, defaults, validation). Theme preference now **loaded from and saved to the DB** (`AppThemeProvider.onPreferenceChange`). Dev line in Settings: "Database ready · schema v1". `lib/id.ts` (expo-crypto UUID), `lib/time.ts`. Babel `inline-import` for `.sql`, Metro: `sql` source ext + `wasm` asset + COOP/COEP headers (SQLite on web).
- Tests added (123 total): migrations (tables, version, bundled in migrations.js, **schema drift guard per table** — verified with a probe column), schema round-trips/defaults/FK/unique/cascade, settings repo (default, round-trip, overwrite, invalid JSON/value/type), ThemeProvider `onPreferenceChange`, navigation: DB status + **theme survives an app "restart"**.
- Verified: `npm run verify` ✅ (3 consecutive full runs with 0 act() warnings); `expo export` Android + web ✅.
- Decisions / gotchas: tests use **better-sqlite3 in-memory with the same migration SQL** as the device. `test-renderer` pinned to 1.2.0 (1.3 pulls react-reconciler 0.34 which needs React 19.3). `unmount()` is async in RNTL 14. `src/db/migrations/migrations.d.ts` is hand-written (drizzle-kit only writes `migrations.js`).
- Validated by user: app boots, DB status shown, Dark survives restart.

## 2026-10-14 — Step 0.3: App shell, design system, i18n, UI kit — ✅
- Done:
  - **Design system** `src/theme/`: `palette.ts` (only raw colors), semantic `ThemeColors` type, `light`/`dark` themes + registry, tokens (spacing, radii, typography variants, icon sizes, durations), `AppThemeProvider` (`system`/`light`/`dark` preference, in-memory until 4.1), `useTheme`, `useThemePreference`, `makeStyles`, `contrastRatio`, `flattenColors`.
  - **Guards**: ESLint `react-native/no-color-literals` + `no-inline-styles` on `src/`; `scripts/check-colors.js` (`npm run check:colors`) added to `verify`.
  - **i18n**: own i18next instance (`createInstance`), sync init, EN/FR/AR locales, `resolveLanguage` from device locales, `applyLayoutDirection` (RTL takes effect after reload), `expo-localization` plugin with `supportsRTL: true`.
  - **UI kit** `src/components/`: Text (variant/color), Icon (Ionicons), Button (4 variants, 3 sizes, loading/disabled), IconButton, TextField (label/error), Card, Chip, Divider, Spacer, EmptyState, Screen (safe area + title + scroll).
  - **Navigation**: root Stack + bottom Tabs (`expo-router/js-tabs`): Decks / Review / Stats / Settings with empty states; React Navigation theme fed from our theme; dev-only **Theme preview** screen (Settings → Developer).
  - Removed unused template deps: `@expo/ui`, `expo-glass-effect`, `expo-symbols`, `expo-device`, `expo-web-browser`.
- Tests added (93 total now): theme completeness per theme, WCAG contrast ≥ 4.5 for 19 color pairs × 2 themes, ThemeProvider (system/override/switch/outside-provider), Text, Button, TextField, EmptyState, i18n key parity + no empty strings, `resolveLanguage`/`isRtlLanguage`, `check-colors` script (incl. "real project passes"), navigation (tabs switch, theme preview opens).
- Verified: `npm run verify` ✅ (0 console errors in tests); lint probe confirms inline styles / color literals are rejected; `expo export` Android + web ✅.
- Decisions / gotchas: **RNTL 14: `fireEvent` is async too → `await fireEvent.press(...)`**. `Tabs` must be imported from `expo-router/js-tabs` (root export deprecated in SDK 57). Test files are exempt from `check:colors`. Theme preference persistence deferred to Step 4.1 as planned.
- Validated by user: tabs, dark mode, French, Theme preview, color change all work.
- User feedback → added in-app **theme choice** (Settings → Appearance: System / Light / Dark) via `useThemePreference`, + 3 tests (96 total). Persistence across restarts moved into Step 0.4 (needs the settings table); the theme option was removed from Step 4.1's scope.

## 2026-10-14 — Step 0.2: Tooling — ✅
- Done: ESLint 9 flat config (`eslint-config-expo` + `eslint-config-prettier`), `lint` = `eslint . --max-warnings=0`. Prettier (`singleQuote`, `trailingComma: all`, width 100; `docs/` ignored). Jest 29 + `jest-expo` preset + RNTL 14. Scripts: `typecheck`, `lint`, `format`, `format:check`, `test`, `test:watch`, `test:coverage`, `verify`, `e2e` (placeholder until 0.5). `src/test-utils/` with `fixedNow`/`FIXED_NOW` and `seededRng` (mulberry32). git initialized.
- Tests added: `src/lib/__tests__/sanity.test.ts`, `src/test-utils/__tests__/rng.test.ts`, `src/test-utils/__tests__/time.test.ts`, `src/app/__tests__/index.test.tsx` (7 tests). Lint verified to catch hooks/purity errors and unused vars with a throwaway probe file.
- Decisions / gotchas: `verify` also runs `format:check`. **RNTL 14 `render` is async → always `await render(...)`**; built-in matchers load from any RNTL import. **TS 6 needs `"types": ["jest"]` in tsconfig.** `npx expo install` put jest/eslint packages under `dependencies`; moved to `devDependencies`.
- Known issues: `npm audit` reports vulnerabilities in transitive dev/tooling deps from the Expo template; not addressed (no `audit fix --force`, it would break SDK pinning).

## 2026-10-14 — Step 0.1: Expo + TypeScript project init — ✅
- Done: Scaffolded with `create-expo-app` default template (Expo SDK 57, RN 0.86, React 19.2, TS 6, Expo Router, React Compiler + typed routes enabled). Moved into repo root, removed demo screens/components/assets and `reset-project` script. App renamed to Kalimat (name/slug/scheme). Placeholder home screen + Stack root layout. Added `typecheck` script.
- Verified: `npm run typecheck` ✅, `npx expo-doctor` 21/21 ✅, `npx expo export --platform android` bundles ✅.
- Decisions / deviations: routes live in `src/app/` (SDK 57 template convention) instead of root `app/`; architecture doc updated. Kept template's `AGENTS.md` (Expo-specific rules: use `npx expo install`, check versioned docs). Template's git repo was dropped; git is initialized in Step 0.2.
- Known issues: none. Unused template deps (expo-glass-effect, expo-symbols, @expo/ui, expo-device, expo-web-browser) kept for now; revisit in 0.3.
- Validated: user ran it on web, "Kalimat" shown, 0 errors / 0 warnings in console. Expo Go check on a phone still recommended.

## 2026-10-13 — Plan update: global design system — ✅
- Done: Added `05-DESIGN-SYSTEM.md` (palette → semantic tokens → themes, text variants, spacing). Step 0.3 now builds it, with lint rules, `check:colors` in verify, contrast tests and a dev Theme preview screen.
- Why: user wants colors/text/background changeable from one place at any time.

## 2026-10-13 — Planning — ✅
- Done: Created `docs/` with goal, architecture, roadmap, testing strategy, workflow and per-phase plans.
- Decisions: Expo + TS + Expo Router, expo-sqlite + Drizzle, Jest + RNTL + Maestro, Supabase for Phase 5. Working app name "Kalimat" (changeable).
- Next: Step 0.1.
