/**
 * Supabase connection settings, inlined at build time from `EXPO_PUBLIC_*` variables (`.env`
 * locally, EAS environment variables for store builds). Only the **publishable** (anon) key goes
 * in the app: every table is protected by Row Level Security. Without them the app runs
 * offline-only and hides the account features.
 */
export type CloudConfig = { url: string; key: string };

export function readCloudConfig(
  url: string | undefined = process.env.EXPO_PUBLIC_SUPABASE_URL,
  key: string | undefined = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
): CloudConfig | null {
  if (!url?.trim() || !key?.trim()) return null;
  if (!/^https:\/\/[^/]+/.test(url.trim())) return null;
  return { url: url.trim(), key: key.trim() };
}
