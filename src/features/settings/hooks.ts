import { useCallback, useMemo } from 'react';

import { notifyChanged, useDb, useDbQuery, type AppDatabase } from '@/db';
import { now } from '@/lib/time';

import { getSetting, setSetting, type SettingKey, type SettingValue } from './repository';

/** A live setting value and a setter that saves it and refreshes every reader. */
export function useSetting<K extends SettingKey>(key: K) {
  const db = useDb();
  const query = useCallback((database: AppDatabase) => getSetting(database, key), [key]);
  const value = useDbQuery(['settings'], query);
  return useMemo(
    () => ({
      value,
      set(next: SettingValue<K>) {
        setSetting(db, key, next, now());
        notifyChanged('settings');
      },
    }),
    [db, key, value],
  );
}
