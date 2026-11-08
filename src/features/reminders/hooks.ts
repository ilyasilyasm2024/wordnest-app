import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform } from 'react-native';

import { useDb, useDbQuery, type AppDatabase } from '@/db';
import { getSetting, setSetting } from '@/features/settings/repository';
import { seededRandom } from '@/lib/random';
import { now } from '@/lib/time';

import {
  cancelScheduledReminders,
  configureNotifications,
  hasNotificationPermission,
  replaceScheduledReminders,
} from './notifications';
import { planReminders, reminderContent } from './plan';
import { keepRefillRegistered } from './refillTask';
import { getReminderInput, getWordPool } from './repository';
import {
  advanceWordCursor,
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

/** Nothing is being shown: the round of words waits where it is. */
function pauseWordCursor(db: AppDatabase) {
  const cursor = getSetting(db, 'wordCursor');
  if (cursor && cursor.after !== null) {
    setSetting(db, 'wordCursor', { index: cursor.index, after: null }, now());
  }
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

let running: Promise<void> = Promise.resolve();
let queued: Promise<void> | null = null;

/**
 * Builds the daily reminders and the word notifications, and replaces the scheduled
 * notifications with them (skips an identical plan).
 *
 * One sync at a time: scheduling hundreds of notifications takes a while, and two syncs
 * overlapping (a settings change while the previous one still runs, or the background refill)
 * would each schedule a full plan: Android refuses past 500 alarms per app. Calls made while a
 * sync runs share one follow-up sync.
 */
export function syncReminders(db: AppDatabase, t: Translate): Promise<void> {
  if (queued) return queued;
  const next = running
    .catch(() => undefined)
    .then(() => {
      queued = null;
      return syncNow(db, t);
    });
  queued = next;
  running = next;
  return next;
}

async function syncNow(db: AppDatabase, t: Translate): Promise<void> {
  const daily = getSetting(db, 'reminderEnabled');
  const words = getSetting(db, 'wordNotifications');
  if (!daily && !words.enabled) {
    pauseWordCursor(db);
    if (lastScheduled !== '') await cancelScheduledReminders();
    lastScheduled = '';
    return;
  }
  await configureNotifications(t('reminders.channel'));
  if (!(await hasNotificationPermission())) {
    pauseWordCursor(db);
    return;
  }
  const at = now();
  const reminders = daily
    ? planReminders({ ...getReminderInput(db, at), time: getSetting(db, 'reminderTime') }).map(
        (item) => ({ at: item.at, ...reminderContent(item, t) }),
      )
    : [];
  const cap = Platform.OS === 'android' ? MAX_WORD_NOTIFICATIONS_ANDROID : MAX_WORD_NOTIFICATIONS;
  const pool = getWordPool(db, words);
  const stored = getSetting(db, 'wordCursor');
  // Paused (off or no words): the round waits, and goes on from the same word when back on.
  const cursor =
    words.enabled && pool.length > 0
      ? advanceWordCursor(stored, at, words, cap)
      : stored && { index: stored.index, after: null };
  if (cursor && JSON.stringify(cursor) !== JSON.stringify(stored)) {
    setSetting(db, 'wordCursor', cursor, at);
  }
  const wordItems = cursor
    ? planWordNotifications(at, words, pool, seededRandom, cursor, cap).map((item) => ({
        at: item.at,
        ...wordNotificationContent(item.word),
      }))
    : [];
  const all = [...reminders, ...wordItems].sort((a, b) => a.at.getTime() - b.at.getTime());
  const key = JSON.stringify(all);
  if (key === lastScheduled) return;
  // Unknown until it succeeds: a failed attempt must be tried again by the next sync.
  lastScheduled = null;
  await replaceScheduledReminders(all);
  lastScheduled = key;
}

/** For tests: forget what was scheduled. */
export function resetReminderSync() {
  lastScheduled = null;
  running = Promise.resolve();
  queued = null;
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
      const on = getSetting(db, 'reminderEnabled') || getSetting(db, 'wordNotifications').enabled;
      keepRefillRegistered(on).catch(() => {});
    }, SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [db, i18n, i18n.language, version, foreground]);
}
