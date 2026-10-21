import type { SupabaseClient } from '@supabase/supabase-js';

import { isVersion, type VersionPolicy } from './version';

/** Reads the version policy for this platform; null when unavailable (offline, no table…). */
export async function fetchVersionPolicy(
  client: SupabaseClient | null,
  platform: string,
): Promise<VersionPolicy | null> {
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('app_config')
      .select('latest_version, min_version')
      .eq('platform', platform)
      .maybeSingle();
    if (error || !data) return null;
    const row = data as { latest_version?: unknown; min_version?: unknown };
    if (!isVersion(row.latest_version) || !isVersion(row.min_version)) return null;
    return { latest: row.latest_version.trim(), min: row.min_version.trim() };
  } catch {
    return null;
  }
}
