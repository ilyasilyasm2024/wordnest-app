#!/usr/bin/env node
/**
 * Live Row Level Security check against your Supabase project (docs/CLOUD.md → "Check RLS").
 * Uses two throw-away test users (create them in Supabase → Authentication → Users, with a
 * password) and only the publishable key:
 *
 *   node scripts/check-rls.mjs
 *
 * Values come from the environment or from `.env`: EXPO_PUBLIC_SUPABASE_URL /
 * EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or SUPABASE_URL / SUPABASE_KEY), and
 * USER_A_EMAIL, USER_A_PASSWORD, USER_B_EMAIL, USER_B_PASSWORD.
 *
 * It writes one deck as A, then checks that B and an anonymous client can't read or change it.
 */
import { createClient } from '@supabase/supabase-js';

try {
  process.loadEnvFile('.env');
} catch {
  // No .env: use the environment only.
}

const env = (...names) => {
  for (const name of names) {
    // Node script, not app code: reading env vars by name is fine here.
    // eslint-disable-next-line expo/no-dynamic-env-var
    const value = process.env[name];
    if (value) return value;
  }
  console.error(`Missing ${names.join(' or ')} (in .env or the environment)`);
  process.exit(2);
};
const url = env('SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_URL');
const key = env('SUPABASE_KEY', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
const client = () => createClient(url, key, { auth: { persistSession: false } });

async function signedIn(prefix) {
  const supabase = client();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: env(`${prefix}_EMAIL`),
    password: env(`${prefix}_PASSWORD`),
  });
  if (error) throw new Error(`${prefix} sign-in failed: ${error.message}`);
  return { supabase, userId: data.user.id };
}

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? '✓' : '✗'} ${label}`);
  if (!ok) failures += 1;
};

const a = await signedIn('USER_A');
const b = await signedIn('USER_B');
const anon = client();
const id = `rls-check-${Date.now()}`;
const deck = {
  user_id: a.userId,
  id,
  name: 'RLS check',
  source_lang: 'en',
  target_lang: 'fr',
  created_at: Date.now(),
  updated_at: Date.now(),
};

const insert = await a.supabase.from('decks').insert(deck);
check(!insert.error, 'A can write its own deck');
const own = await a.supabase.from('decks').select('id').eq('id', id);
check(own.data?.length === 1, 'A can read its own deck');

const other = await b.supabase.from('decks').select('id').eq('id', id);
check(!other.error && other.data?.length === 0, "B can't read A's deck");
const update = await b.supabase.from('decks').update({ name: 'hacked' }).eq('id', id).select();
check((update.data?.length ?? 0) === 0, "B can't change A's deck");
const spoof = await b.supabase.from('decks').insert({ ...deck, id: `${id}-spoof` });
check(Boolean(spoof.error), "B can't write rows owned by A");

const anonymous = await anon.from('decks').select('id').eq('id', id);
check((anonymous.data?.length ?? 0) === 0, "Anonymous can't read decks");
const deleteAnon = await anon.rpc('delete_my_account');
check(Boolean(deleteAnon.error), "Anonymous can't call delete_my_account");

await a.supabase.from('decks').delete().eq('id', id);
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll RLS checks passed');
process.exit(failures ? 1 : 0);
