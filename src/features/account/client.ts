import 'expo-sqlite/localStorage/install';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { readCloudConfig } from '@/lib/cloudConfig';

let client: SupabaseClient | null | undefined;

/**
 * The Supabase client, or null when this build has no cloud config (offline-only app).
 * The session is kept in expo-sqlite's localStorage (app-private storage), as the Expo guide
 * recommends: SecureStore's value size limit is too small for Supabase sessions.
 */
export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const config = readCloudConfig();
  client = config
    ? createClient(config.url, config.key, {
        auth: {
          storage: localStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;
  if (client) {
    const auth = client.auth;
    AppState.addEventListener('change', (state) => {
      if (state === 'active') auth.startAutoRefresh();
      else auth.stopAutoRefresh();
    });
  }
  return client;
}
