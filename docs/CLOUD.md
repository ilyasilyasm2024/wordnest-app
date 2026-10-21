# Cloud setup (Supabase) — Phase 5

The app works fully **without** this: no config → offline-only, account features hidden.
Only the **publishable (anon) key** ever goes into the app. Secrets (service role, AI key) live
only in Supabase.

## 1. Create the project
1. https://supabase.com → New project (region close to users, e.g. EU West). Save the DB password.
2. **SQL Editor** → run every file of `supabase/migrations/` in name order.
3. **Authentication → Sign In / Providers → Email**: enabled; "Confirm email" on.
4. **Authentication → Email Templates → Magic Link**: the app signs in with a **code**, so the
   template must show `{{ .Token }}`, e.g.
   `<h2>Your WordNest code</h2><p>Enter this code in the app: <b>{{ .Token }}</b></p>`
   (do the same in "Confirm signup" for brand-new accounts).
5. **Authentication → Rate limits**: defaults are fine to start. For real users, set up custom SMTP
   (Supabase's built-in email is limited to a few emails per hour).

## 2. Connect the app
- **Settings → API Keys**: copy the **publishable** key (`sb_publishable_…`). Never copy the
  secret key (`sb_secret_…`) into the app or `.env`.
- Project URL: the **Connect** button (or Data API), or `https://<Project ID>.supabase.co` from
  Settings → General.
- Local dev: `cp .env.example .env` and fill both values, then `npx expo start -c`.
- Store builds (EAS): add the same two variables as EAS environment variables
  (`npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --value … --environment production --visibility plaintext`,
  same for `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).

## 3. Check RLS (Row Level Security)
Create two test users with a password (Authentication → Users → Add user, tick "Auto Confirm
User"), add them to `.env` (`USER_A_EMAIL`, `USER_A_PASSWORD`, `USER_B_EMAIL`, `USER_B_PASSWORD`;
the script also reads the Supabase URL and publishable key from there), then:
```bash
node scripts/check-rls.mjs
```
Every line must be ✓. `npm test` also checks the SQL files statically
(`scripts/__tests__/supabase-schema.test.js`).

## AI assist (Step 5.3)
By default the app uses **the user's own Google Gemini key** (Settings → AI assistant, free tier)
and the server below is not used. To offer AI through accounts instead, deploy the function as
described and build with `EXPO_PUBLIC_AI_SERVER=true`.

1. Get an Anthropic API key (console.anthropic.com) — it stays a **Supabase secret**, never in the app.
2. Install the Supabase CLI, then from the repo root:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-…
   npx supabase functions deploy ai-assist
   ```
   Optional: `npx supabase secrets set AI_MODEL=…` (default `claude-haiku-5-5`: fast and cheap).
   **Other providers** (any OpenAI-compatible API: xAI Grok, Google Gemini, Groq, OpenRouter…):
   ```bash
   npx supabase secrets set AI_PROVIDER=openai-compatible AI_API_KEY=… \
     AI_BASE_URL=https://api.groq.com/openai/v1 AI_MODEL=<model name from the provider>
   ```
3. Each signed-in user gets 50 AI requests per day (`DAILY_LIMIT` in
   `supabase/functions/ai-assist/logic.ts`, counted by `ai_take_quota()`).
- The function checks the user's JWT, validates input, counts the quota, calls the model, and
  strictly parses its JSON. The app re-checks the answer and **never saves anything by itself**:
  suggestions fill the form, generated decks are a preview until "Save".
- Logic and handler are plain TypeScript tested in Jest; `index.ts` only wires Deno.

## Share links (removed)
The app no longer offers share links (user decision): sharing is by file (WordNest, PDF, CSV).
The `shared_decks` table / `get_shared_deck()` from `20261015140000_shared_decks.sql` are unused;
the migration file is kept so already-applied history stays consistent.

## How sync works (Step 5.2)
- SQLite triggers (migration `0004_sync_triggers`) put every local insert/update/delete in
  `sync_outbox` with the real time of the change. Rows written from the server are applied with a
  muted `applying` flag, so they are not uploaded back.
- A sync = pull rows with `rev` > the last cursor per table → merge → push the outbox.
- Conflicts: **last write wins** on the change time (equal time → server wins). Review logs are
  append-only (union). Deletions travel as soft deletes (`deleted_at`) or `purged` tombstones.
- Same tag name created on two phones → merged, smallest id kept everywhere.
- When: after sign-in, app foreground, 15 s after local changes, Settings → "Sync now". Failures
  retry with backoff (5 s → 10 min) and never block the app.
- Not synced: images (stay on their phone) and settings (per phone).

## What is stored in the cloud
Decks, words (without images), tags, scheduling state and review history, per user, protected by
RLS, plus a daily AI-use counter. Words sent to AI assist are processed by the AI provider
(Anthropic) to produce the answer. Deleting the account (Settings → Account) deletes all of it. Update the privacy policy and the
Play "Data safety" form before shipping a build with cloud enabled.
