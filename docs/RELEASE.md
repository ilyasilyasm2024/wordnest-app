# Release guide — Android / Google Play

> First release, all the Play Console answers, listing texts and graphics: **[store/PLAY-CONSOLE.md](store/PLAY-CONSOLE.md)**.

WordNest is built in the cloud with **EAS Build** (Expo's build service, which runs Gradle for us).
No Android Studio or local SDK is needed.

| Profile (`eas.json`) | Output | Use |
|---|---|---|
| `preview` | **APK** | Install directly on a phone to test the real app (real icon, splash, no Expo Go) |
| `production` | **AAB** (Android App Bundle) | Upload to Google Play. `versionCode` auto-increments on every build |

App identity (`app.json`): name **WordNest**, Android package **`com.ilyasqb.wordnest`** (permanent once on Play), version `1.0.0`.

---

## One-time setup

1. Create a free Expo account: <https://expo.dev/signup>
2. In the project folder, log in and link the project (interactive):
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init        # adds extra.eas.projectId to app.json — commit it
   ```

## 1. Test build (APK)

```bash
npx eas-cli@latest build --platform android --profile preview
```
- First time, answer **Yes** to "Generate a new Android Keystore?" — EAS stores it safely (it signs every update; never lose it).
- When the build finishes (≈10–20 min), open the link / QR code on the phone, download the APK and install it (allow "install unknown apps").
- Check: home-screen icon, splash, all features.

## 2. Store build (AAB)

```bash
npx eas-cli@latest build --platform android --profile production
```
Download the `.aab` from the build page.

## 3. Google Play Console (first release is manual)

1. <https://play.google.com/console> → **Create app** → name "WordNest", default language, App, Free.
2. **Set up your app** (dashboard checklist):
   - **Privacy policy**: publish [store/privacy-policy.md](store/privacy-policy.md) at a public URL (step-by-step in [store/PLAY-CONSOLE.md](store/PLAY-CONSOLE.md)) and paste the link.
   - **App access**: all functionality available without special access.
   - **Ads**: no ads.
   - **Content rating**: fill the questionnaire (education, no sensitive content).
   - **Target audience**: e.g. 13+ (choosing under-13 adds Families policy requirements).
   - **Data safety**: no data collected or shared; data stays on the device (see the privacy policy).
   - **Store listing**: short + full description, app icon (`assets/images/icon.png`, 512×512 export), feature graphic 1024×500, at least 2 phone screenshots.
3. **Testing → Internal testing** → Create release → upload the `.aab` → add testers (your Gmail) → roll out.
4. Install from the internal-testing link, test, then promote to **Closed testing**. New personal developer accounts must run a closed test (currently 12 testers for 14 days) before **Production** access — check the Console for the current rule.

## Troubleshooting
- **"Unknown error. See logs of the Install dependencies build phase"** with `npm error Exit handler never called!`: the root cause was `package-lock.json` entries resolved from a **private registry** (this machine's global `~/.npmrc` points to a company Nexus). EAS can't reach it, downloads time out, npm crashes. Fixed by rewriting them to `https://registry.npmjs.org/`; a test (`scripts/__tests__/brand.test.js`) now fails if any locked package resolves elsewhere. The project `.npmrc` forces the public registry for new installs — if the test fails after installing something, run: `sed -i 's#"resolved": "https://monitor.navimarsystems.com/repository/npm-group/#"resolved": "https://registry.npmjs.org/#g' package-lock.json` and check with a clean `npm ci --userconfig /dev/null`.
- The `eas-build-on-error` script prints npm's debug log into the EAS build log when a build fails — that is how the cause above was found.
- Read build logs from the terminal: `npx eas-cli@latest build:view <id> --json` → `logFiles`.

## Later releases

1. Bump `version` in `app.json` for user-visible versions (e.g. 1.1.0). `versionCode` increments automatically.
2. `npx eas-cli@latest build --platform android --profile production`
3. Upload the new AAB, or automate with `npx eas-cli@latest submit --platform android --profile production` (needs a Google service-account key; see Expo docs "Submit to the Google Play Store").

## Before each production build — checklist
- [ ] `npm run verify` green, everything committed (EAS builds the committed project).
- [ ] App tested on a phone with the `preview` APK.
- [ ] Privacy policy still accurate (update it when sync/AI from Phase 5 ship — they send data to a server).

## Release 1.3.2 — fix: 1.3.1 closed at launch

- 1.3.1 crashed at start on Android: R8 removed the constructor WorkManager (`expo-background-task`) needs. 1.3.2 keeps it with R8 rules (`expo-build-properties` → `extraProguardRules`). It contains everything from 1.3.1.
- Before handing a build over, check it on the emulator:
  1. Download the `.aab` from EAS.
  2. `java -jar bundletool.jar build-apks --bundle=app.aab --output=out.apks --mode=universal --ks=~/.android/debug.keystore --ks-pass=pass:android --ks-key-alias=androiddebugkey --key-pass=pass:android`
  3. `unzip out.apks`, then `emulator -avd Medium_Phone`.
  4. `adb install -r universal.apk`, launch the app, and read `adb logcat` for `FATAL`.
- Release notes (Play Console): the 1.3.1 notes below, plus EN "Fixed: the app closed at launch on some phones." / FR "Correction : l’app se fermait au lancement sur certains téléphones." / AR "إصلاح: كان التطبيق يُغلق عند فتحه على بعض الهواتف."

## Release 1.3.1 — pictures, articles, word notifications, study rounds, save files

- Fix: starter decks had no pictures in the 1.3.0 store build. Decks added with 1.3.0 get their pictures on the first start of 1.3.1.
- Fix: Android read every word in the phone's language (expo-speech refused "fr-FR"). It now reads in the deck language.
- Nouns come with their article: the AI asks for it (FR/DE/ES/IT/PT/NL). Starter decks added before the article fix are updated once.
  - The server AI needs `npx supabase functions deploy ai-assist`. The own-key AI already has it.
- Word notifications go round all the chosen words: each once, then all again. A background refill keeps them coming without opening the app (`expo-background-task`). The round never starts over and never skips a word.
- New Android permission `SCHEDULE_EXACT_ALARM` ("Alarms & reminders"). The user allows it from Settings → Word notifications. If Play Console asks about it, answer that it is for user-chosen word reminders at exact times.
- Study: a mistake moves on to the next word. Missed words are offered again at the end, round after round.
- Share deck: save the WordNest file, PDF or CSV on the phone (Android folder picker).
- Decks tab: labelled "Add new deck" and "Browse starter decks" buttons at the top. "Add words with AI" looks like "Add card".
- ⚠️ Test the internal-testing build before rolling out:
  - starter pictures;
  - French read in French;
  - word notifications with the app closed for hours;
  - the exact timing button;
  - saving a file into Downloads.
- After it is live on Google Play: Supabase → `app_config` → android `latest_version` = `1.3.1`.

Release notes (Play Console):
- EN: "Starter decks show their pictures, and words are read aloud in the right language. Nouns come with their article (le/la, der/die/das). Word notifications go through all your words, even when you don't open the app. A mistake no longer blocks you: missed words come back at the end of the session. Save a deck as a file, PDF or CSV on your phone."
- FR: "Les paquets de départ affichent leurs images, et les mots sont lus dans la bonne langue. Les noms ont leur article (le/la, der/die/das). Les notifications de mots passent par tous vos mots, même sans ouvrir l’app. Une erreur ne vous bloque plus : les mots manqués reviennent à la fin de la séance. Enregistrez un paquet en fichier, PDF ou CSV sur votre téléphone."
- AR: "المجموعات الجاهزة تعرض صورها، والكلمات تُقرأ باللغة الصحيحة. الأسماء تأتي مع أداة التعريف (le/la، der/die/das). إشعارات الكلمات تمر على كل كلماتك حتى دون فتح التطبيق. الخطأ لم يعد يوقفك: الكلمات التي أخطأت فيها تعود في نهاية الجلسة. احفظ مجموعة كملف أو PDF أو CSV على هاتفك."

## Release 1.3.0 — Expo SDK 58, A1 starter decks with pictures, new words per session

- Expo SDK 58 (React Native 0.88): the current Expo Go only opens SDK 58 projects.
- Starter decks: the official English A1 words, 20 topics, 902 words, 744 pictures (bundled).
  - Learn English, French, German or Arabic, with translations in one of the three others.
  - French and German nouns come with their articles.
- "New words per session" (default 7) replaces "New words per day": the next session brings the next words, on the same day too.
- My decks: a filter by language pair.
- ⚠️ SDK 58 turns on R8 minification for release builds by default. Install the internal-testing build and try every screen before rolling out. If something breaks only in the store build, turn minification off with `expo-build-properties` (`android.enableMinifyInReleaseBuilds: false`).
- After it is live on Google Play: Supabase → `app_config` → android `latest_version` = `1.3.0`.

Release notes (Play Console):
- EN: "Ready-made starter decks with pictures: the official English A1 words in 20 topics. Learn English, French, German or Arabic. Choose how many new words each session brings (7 by default). Filter your decks by language."
- FR: "Des paquets prêts à l’emploi avec images : les mots officiels d’anglais du niveau A1, en 20 thèmes. Apprenez l’anglais, le français, l’allemand ou l’arabe. Choisissez combien de nouveaux mots arrivent à chaque séance (7 par défaut). Filtrez vos paquets par langue."
- AR: "مجموعات جاهزة مع صور: كلمات الإنجليزية الرسمية للمستوى A1 في 20 موضوعًا. تعلّم الإنجليزية أو الفرنسية أو الألمانية أو العربية. اختر عدد الكلمات الجديدة في كل جلسة (7 افتراضيًا). صفِّ مجموعاتك حسب اللغة."

## Release 1.2.0 — word pictures in PDF, Leitner in days, choice-mode fix

- EAS env (production + preview, project scope): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  (added 2026-10-17 because `eas env:list` showed none; the 1.1.0 build already had a working cloud config).
- After it is live on Google Play: Supabase → `app_config` → android `latest_version` = `1.2.0`.

## Release 1.1.0 — accounts, sync, AI, notifications, PDF (checklist)
1. **Supabase**: every file of `supabase/migrations/` run in the SQL editor (incl.
   `20261016100000_card_favorite.sql`), templates with `{{ .Token }}`, custom SMTP on,
   `node scripts/check-rls.mjs` all ✓.
2. **EAS environment variables** (production + preview; only the public values — never the test
   users or any secret):
   ```bash
   npx eas-cli@latest env:create --environment production --environment preview \
     --name EXPO_PUBLIC_SUPABASE_URL --value https://<project>.supabase.co --visibility plaintext
   npx eas-cli@latest env:create --environment production --environment preview \
     --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value sb_publishable_… --visibility plaintext
   ```
   `eas.json` profiles use `"environment": "production"` / `"preview"`.
3. **GitHub Pages** (`wordnest-privacy` repo): upload the new `docs/store/privacy-policy.html`
   (as `index.html`), `docs/store/delete-account.html` and `supabase/templates/logo.png`.
4. **Build**: `npx eas-cli@latest build -p android --profile production` (versionCode auto).
5. **Play Console**:
   - *App content → Data safety*: collected (optional, only with an account): **Email address**
     (account management), **App activity / user content: words & study history** (app
     functionality, sync). Encrypted in transit: yes. Users can request deletion: yes →
     `https://<pages>/delete-account.html`. Not shared with third parties (AI requests go from the
     phone to Google only when the user adds their own key — a user-initiated transfer).
   - *App content → Data deletion*: account deletion URL = the page above.
   - Permissions: camera (optional card photos), notifications (reminders) — no special
     declaration needed; no exact alarms, no microphone, no storage.
   - *Content rating*: re-answer if asked (user-generated / AI text: yes).
   - Release: Testing → Internal testing → Create release → upload the AAB → notes → roll out.

## After each store release — update prompt
Supabase → Table Editor → `app_config` → row `android`:
- `latest_version` = the version just published (e.g. `1.2.0`) → older apps show "Update available"
  (users can tap Later; asked again for the next version).
- `min_version` = raise it **only** when old versions must stop working (e.g. a sync/database change)
  → older apps show "Update required" (no Later).
Only bump `latest_version` once the new version is actually live on Google Play.
