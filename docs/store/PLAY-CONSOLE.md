# Publishing WordNest on Google Play — step by step

Everything prepared for the first release. Do the steps in order; the build itself is in [../RELEASE.md](../RELEASE.md).

---

## Step 1 — Publish the privacy policy ✅ done

Published on GitHub Pages: **https://ilyasilyasm2024.github.io/wordnest-privacy/** (also linked in the app: Settings → About → Privacy policy). If you edit the policy, update `privacy-policy.md`, regenerate/upload the HTML to that repo, and keep both in sync.

<details><summary>How it was / can be published</summary>


Google requires a **public URL** for the privacy policy.

1. Open <https://sites.google.com> → **Blank site**.
2. Title: `WordNest Privacy Policy`.
3. Copy the text of [privacy-policy.md](privacy-policy.md) (headings + paragraphs) into the page.
4. **Publish** → choose a web address, e.g. `wordnest-privacy` → Publish.
5. Copy the URL (looks like `https://sites.google.com/view/wordnest-privacy`). You will paste it in Play Console.

Alternative: upload [privacy-policy.html](privacy-policy.html) to any static host (GitHub Pages, Netlify).

</details>

## Step 2 — Build the app (see RELEASE.md)

```bash
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile production
```
Download the `.aab` when the build is done.

Optional but recommended first: the `preview` APK, to install and check the real app — and to take screenshots.

## Step 3 — Screenshots (≈5 min)

Install the APK (or use Expo Go) and take **4–6 portrait screenshots** (Power + Volume down):
1. Decks list (with 2–3 decks)
2. A deck with its words and the mode picker
3. A flashcard (answer revealed, rating buttons visible)
4. Multiple choice after a right answer
5. Match pairs board
6. Session summary or the Review tab

Tip: use a deck with real words, light mode, and no personal notifications in the status bar.

## Step 4 — Create the app in Play Console

<https://play.google.com/console> → **Create app**
- App name: `WordNest: Vocabulary Cards`
- Default language: English (United States) – en-US
- App or game: **App** · Free or paid: **Free**
- Accept the declarations → **Create app**

## Step 5 — "Set up your app" answers (Dashboard → App content)

| Section | Answer |
|---|---|
| **Privacy policy** | `https://ilyasilyasm2024.github.io/wordnest-privacy/` |
| **App access** | All functionality is available without special access |
| **Ads** | No, my app does not contain ads |
| **Content rating** | Start questionnaire → email ilyas.qb.dev@gmail.com → category **"All Other App Types"** (or Education/Reference if offered) → answer **No** to violence, sexual content, profanity, drugs, gambling, user-generated content sharing, location sharing, purchases of digital goods → Save → Submit. Expected rating: Everyone / PEGI 3 |
| **Target audience and content** | Age groups **13–15, 16–17, 18+** (choosing under 13 adds the Families policy). App unintentionally appealing to children: No |
| **News app** | No |
| **COVID-19 contact tracing / status** | My app is not a publicly available COVID-19 app |
| **Data safety** | Does your app collect or share any of the required user data types? **No**. (Everything stays on the device; no account.) → Next → Submit |
| **Government app** | No |
| **Financial features** | My app doesn't provide any financial features |
| **Health** | My app doesn't have any health features |
| **Advertising ID** | No (the app doesn't use it) |

## Step 6 — Store listing

**Grow → Store presence → Main store listing**: copy texts from [listing-en.md](listing-en.md), upload `assets/store/play-icon-512.png`, `assets/store/feature-graphic.png` and the screenshots. Category: **Education**. Contact email: ilyas.qb.dev@gmail.com.

## Step 7 — Upload the build (Internal testing — available tonight)

**Test and release → Testing → Internal testing**
1. **Testers** tab → create an email list with your own Gmail → Save.
2. **Create new release** → Play App Signing: accept (recommended) → upload the `.aab` → release name `1.0.0 (1)` → release notes from listing-en.md → **Next → Save → Start rollout**.
3. Open the **opt-in link** from the Testers tab on your phone → install WordNest from Google Play.

## Step 8 — Going public (Production)

- New **personal** developer accounts must first run a **closed test** with enough testers for a minimum period (when this guide was written: **12 testers opted in for 14 continuous days**) before Google unlocks Production. Check **Dashboard → "Publish your app"** for the exact rule on your account.
  1. **Testing → Closed testing** → create a track → add testers (Google Group or email list) → promote the same release.
  2. Ask friends/family to opt in and keep the app installed for the whole period.
  3. Then **Apply for production access**, answer the short questionnaire, and promote the release to **Production**. Google review usually takes from a few hours to a few days.
- Organization accounts can usually go to Production directly after review.

## Later updates
Bump `version` in `app.json` (e.g. `1.0.1`), build `production` again (versionCode increments automatically), upload to the track, roll out.
