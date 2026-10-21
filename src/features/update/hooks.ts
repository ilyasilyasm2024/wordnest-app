import Constants from 'expo-constants';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { getSupabase } from '@/features/account/client';
import { useSetting } from '@/features/settings/hooks';

import { fetchVersionPolicy } from './check';
import { updateStatus, type UpdateStatus, type VersionPolicy } from './version';

/** Checks again at most this often while the app keeps coming back to the foreground. */
const RECHECK_MS = 60 * 60_000;

export function appVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

/**
 * Asks the server which versions are current (on start and when the app returns to the
 * foreground). Offline or without cloud config nothing is shown: the app never blocks for that.
 */
export function useUpdateCheck() {
  const dismissed = useSetting('updateDismissedVersion');
  const [policy, setPolicy] = useState<VersionPolicy | null>(null);
  const lastCheck = useRef(0);

  const check = useCallback(() => {
    if (Date.now() - lastCheck.current < RECHECK_MS) return;
    lastCheck.current = Date.now();
    fetchVersionPolicy(getSupabase(), Platform.OS)
      .then((next) => {
        if (next) setPolicy(next);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [check]);

  const status: UpdateStatus = policy
    ? updateStatus(appVersion(), policy, dismissed.value)
    : 'none';
  return {
    status,
    latest: policy?.latest ?? '',
    later: () => {
      if (policy) dismissed.set(policy.latest);
    },
  };
}
