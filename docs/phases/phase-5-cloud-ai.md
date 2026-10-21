# Phase 5 — Cloud & AI

**Phase goal:** optional account to sync across devices, AI help to create cards faster, and deck sharing. **The app must keep working 100% offline and without an account.**

**Needs from the user:** a Supabase account/project, and an AI API key (stored only as a Supabase secret, never in the app).

**Regression guard:** all previous tests + E2E 00–40, and an explicit test that the app works with no network / no account.

---

## Step 5.1 — Supabase + auth (optional)

**Tasks**
- Supabase project; Postgres tables mirroring local syncable tables + `user_id`; Row Level Security (user sees only own rows).
- Auth: email magic link / password (+ Google later). Session stored securely (`expo-secure-store`).
- Settings → Account: sign in / sign out / delete account.
- Env config via `app.config.ts` + `.env` (public anon key only).

**User can…**
- [ ] Sign in and out; the app still works fully when signed out.

**Tests to add**
- Auth service with mocked Supabase client (sign in success/failure, sign out clears session).
- SQL/RLS policies checked with a script (documented) against the Supabase project.

---

## Step 5.2 — Two-way sync

**Tasks**
- `features/sync/` engine: push local changes since `lastSyncedAt` (by `updatedAt`), pull remote changes, merge with **last-write-wins** per row, soft deletes propagate.
- Review logs are append-only → union merge (no conflicts).
- Triggers: on app foreground, after a session, manual "Sync now"; exponential backoff on failure; never blocks UI.
- First sign-in on a device with local data: merge (no data loss).
- Sync status indicator.

**User can…**
- [ ] Create a deck on phone A, see it on phone B after sync.
- [ ] Edit offline, reconnect → changes uploaded.

**Tests to add**
- Merge function (pure) exhaustive: local newer, remote newer, equal timestamps (deterministic tie-break), delete vs edit, review-log union.
- Engine with a fake remote: offline → queue → online → converges; idempotent re-sync.
- E2E: `e2e/50-sync.yaml` (manual-assisted, documented).

---

## Step 5.3 — AI assist

**Tasks**
- Supabase Edge Function `ai-assist` (holds the API key): actions `suggestTranslation`, `generateExamples`, `generateDeckFromTopic` (e.g. "20 kitchen words EN→AR").
- Card editor: "✨ Suggest" buttons; topic-to-deck generator with preview & edit before saving.
- Requires sign-in; rate limit per user; clear error messages; nothing auto-saved without user confirmation.

**User can…**
- [ ] Type a word and get a suggested translation + example sentence.
- [ ] Generate a small deck from a topic, edit it, save it.

**Tests to add**
- Client: request/response parsing, malformed AI output handled, errors shown.
- Edge function unit tests (input validation, rate limit) with mocked model call.

---

## Step 5.4 — Share a deck

**Tasks**
- Share as file (`.kalimat.json` / CSV via existing export) — works without account.
- (If signed in) share link → recipient imports a copy.

**User can…**
- [ ] Send a deck to a friend who imports it.

**Tests to add**
- Deck package serialize/parse round-trip; version field + rejection of unknown future versions.

---

## Phase 5 exit criteria
- Sync converges across two devices; app fully usable offline/no-account; AI assist works via Edge Function; E2E 00–50 pass.
