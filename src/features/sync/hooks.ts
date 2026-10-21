import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { notifyChanged, useDb, useDbQuery, type AppDatabase } from '@/db';
import { getSupabase } from '@/features/account/client';
import { useAuth, useSession } from '@/features/account/hooks';

import { syncOnce } from './engine';
import { getState } from './local';
import { backoffMs } from './merge';
import { supabaseRemote } from './remote';
import { getSyncStatus, setSyncRequester, setSyncStatus, subscribeSyncStatus } from './status';

/** Local edits are uploaded this long after the last change (a study session settles first). */
export const CHANGE_DEBOUNCE_MS = 15_000;

const DATA_TABLES = [
  'decks',
  'cards',
  'card_progress',
  'review_logs',
  'tags',
  'card_tags',
] as const;
const changeStamp = (database: AppDatabase) => ({ at: getState(database, 'lastSyncedAt') });

/**
 * Background sync while signed in: right after sign-in, when the app comes to the foreground,
 * shortly after local changes, and on "Sync now". Failures retry with exponential backoff and
 * never block the UI; signed out (or no cloud config) it does nothing.
 */
export function useSyncRunner() {
  const db = useDb();
  const session = useSession(useAuth());
  const userId = session?.user.id;
  const changes = useDbQuery(DATA_TABLES, changeStamp);
  const running = useRef(false);
  const failures = useRef(0);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runRef = useRef<() => void>(() => {});

  useEffect(() => {
    const client = getSupabase();
    if (!userId || !client) {
      setSyncStatus({ state: 'off' });
      setSyncRequester(null);
      return;
    }
    const remote = supabaseRemote(client, userId);
    const run = async () => {
      if (running.current) return;
      running.current = true;
      if (retry.current) clearTimeout(retry.current);
      setSyncStatus({ state: 'syncing' });
      try {
        const result = await syncOnce(db, remote, userId);
        failures.current = 0;
        setSyncStatus({ state: 'idle', lastSyncedAt: Date.now(), error: undefined });
        if (result.applied > 0) notifyChanged(...DATA_TABLES);
      } catch (error) {
        failures.current += 1;
        const message =
          (error as { message?: unknown } | null)?.message !== undefined
            ? String((error as { message: unknown }).message)
            : String(error);
        console.warn('Sync failed', error);
        setSyncStatus({ state: 'error', error: message.slice(0, 200) });
        retry.current = setTimeout(() => runRef.current(), backoffMs(failures.current));
      } finally {
        running.current = false;
      }
    };
    runRef.current = () => {
      run().catch(() => {});
    };
    setSyncRequester(runRef.current);
    runRef.current();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') runRef.current();
    });
    return () => {
      subscription.remove();
      if (retry.current) clearTimeout(retry.current);
      setSyncRequester(null);
    };
  }, [db, userId]);

  useEffect(() => {
    if (!userId) return;
    const timer = setTimeout(() => runRef.current(), CHANGE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [changes, userId]);
}

export function useSyncStatus() {
  return useSyncExternalStore(subscribeSyncStatus, getSyncStatus, getSyncStatus);
}
