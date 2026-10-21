import type { Session } from '@supabase/supabase-js';
import { useEffect, useMemo, useState } from 'react';

import { createAuth, type Auth } from './auth';
import { getSupabase } from './client';

/** The auth service, or null when this build has no cloud config. */
export function useAuth(): Auth | null {
  return useMemo(() => {
    const client = getSupabase();
    return client ? createAuth(client) : null;
  }, []);
}

/** The current session (undefined while loading, null when signed out). */
export function useSession(auth: Auth | null): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(auth ? undefined : null);
  useEffect(() => {
    if (!auth) return;
    let active = true;
    auth
      .getSession()
      .then((current) => active && setSession(current))
      .catch(() => active && setSession(null));
    const unsubscribe = auth.onChange((next) => setSession(next));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth]);
  return session;
}
