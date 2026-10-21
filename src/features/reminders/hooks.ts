import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform } from 'react-native';

import { useDb, useDbQuery, type AppDatabase } from '@/db';
import { getSetting } from '@/features/settings/repository';
import { seededRandom } from '@/lib/random';
import { now } from '@/lib/time';

import {
  cancelScheduledReminders,
  configureNotifications,
  hasNotificationPermission,
  replaceScheduledReminders,
} from './notifications';
import { planReminders, reminderContent } from './plan';
import { getReminderInput, getWordPool } from './repository';
import {
  MAX_WORD_NOTIFICATIONS,
  MAX_WORD_NOTIFICATIONS_ANDROID,
  planWordNotifications,
  wordNotificationContent,
} from './wordPlan';

/** Waits for a burst of changes (a study session) to settle before rescheduling. */
export const SYNC_DELAY_MS = 1500;

const SYNC_TABLES = ['review_logs', 'card_progress', 'cards', 'decks', 'settings'] as const;

/** A fresh object each time one of SYNC_TABLES changes: the effect below keys on it. */
const changeStamp = (database: AppDatabase) => ({
  enabled: getSetting(database, 'reminderEnabled'),
});

let lastScheduled: string | null = null;

/**
 * Builds the daily reminders and the word notifications, and replaces the scheduled
 * notifications with them (skips an identical plan).
 */
export async function syncReminders(
  db: AppDatabase,
  t: (key: string, options?: Record<string, unknown>) => string,
): Promise<void> {
  const daily = getSetting(db, 'reminderEnabled');
  const words = getSetting(db, 'wordNotifications');
  if (!daily && !words.enabled) {
    if (lastScheduled !== '') await cancelScheduledReminders();
    lastScheduled = '';
    return;
  }
  await configureNotifications(t('reminders.channel'));
  if (!(await hasNotificationPermission())) return;
  const at = now();
  const reminders = daily
    ? planReminders({ ...getReminderInput(db, at), time: getSetting(db, 'reminderTime') }).map(
        (item) => ({ at: item.at, ...reminderContent(item, t) }),
      )
    : [];
  // Same words all day (seeded by the local day), so re-planning doesn't reshuffle them.
  const day = Math.floor((at.getTime() - at.getTimezoneOffset() * 60_000) / 86_400_000);
  const cap = Platform.OS === 'android' ? MAX_WORD_NOTIFICATIONS_ANDROID : MAX_WORD_NOTIFICATIONS;
  const wordItems = planWordNotifications(
    at,
    words,
    getWordPool(db, words),
    seededRandom(day),
    cap,
  ).map((item) => ({ at: item.at, ...wordNotificationContent(item.word) }));
  const all = [...reminders, ...wordItems].sort((a, b) => a.at.getTime() - b.at.getTime());
  const key = JSON.stringify(all);
  if (key === lastScheduled) return;
  lastScheduled = key;
  await replaceScheduledReminders(all);
}

/** For tests: forget what was scheduled. */
export function resetReminderSync() {
  lastScheduled = null;
}

/**
 * Keeps the scheduled reminders up to date: after studying, on settings changes, on language
 * changes and when the app comes back to the foreground (a new day may have started).
 */
export function useReminderSync() {
  const db = useDb();
  const { i18n } = useTranslation();
  const [foreground, setForeground] = useState(0);
  const version = useDbQuery(SYNC_TABLES, changeStamp);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setForeground((n) => n + 1);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      syncReminders(db, i18n.t.bind(i18n)).catch(() => {});
    }, SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [db, i18n, i18n.language, version, foreground]);
}
