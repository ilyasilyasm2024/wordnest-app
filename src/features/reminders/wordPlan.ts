/**
 * Word notifications (pure): every few minutes or hours inside the user's active hours, a
 * notification shows one word from the chosen decks / favorites, so the words stay in mind.
 * The words go round: every word once (shuffled), then all again, for as long as it takes. A
 * cursor remembers how far the round got, so each new plan (app opened, background refresh)
 * continues with the next word, and no word is skipped when the plan ran out.
 */
import { shuffle, type Rng } from '@/lib/random';

/** How often a word shows up, in minutes. */
export const WORD_EVERY_MINUTES = [2, 5, 7, 10, 15, 20, 30, 45, 60, 120, 180, 240, 360] as const;
export type WordEveryMinutes = (typeof WORD_EVERY_MINUTES)[number];

/**
 * Phones keep a limited number of scheduled notifications (iOS: 64 for the whole app; Android:
 * 500 alarms per app), with room left for the study reminders. The plan is refilled when the app
 * is opened and by the background refresh.
 */
export const MAX_WORD_NOTIFICATIONS = 40;
export const MAX_WORD_NOTIFICATIONS_ANDROID = 400;

/** How far ahead to look for slots (a one-hour window every 6 h still fills any cap). */
const MAX_PLAN_DAYS = 400;

export type WordNotificationSettings = {
  enabled: boolean;
  deckIds: string[];
  favorites: boolean;
  everyMinutes: WordEveryMinutes;
  /** Active hours, local time: first and last possible hour (inclusive). */
  startHour: number;
  endHour: number;
};

export const DEFAULT_WORD_NOTIFICATIONS: WordNotificationSettings = {
  enabled: false,
  deckIds: [],
  favorites: true,
  everyMinutes: 180,
  startHour: 9,
  endHour: 21,
};

/** Reads stored settings; older versions stored `everyHours` instead of `everyMinutes`. */
export function parseWordNotificationSettings(
  value: unknown,
): WordNotificationSettings | undefined {
  const v = value as (Partial<WordNotificationSettings> & { everyHours?: unknown }) | null;
  if (
    v &&
    typeof v === 'object' &&
    v.everyMinutes === undefined &&
    typeof v.everyHours === 'number'
  ) {
    const { everyHours, ...rest } = v;
    return parseWordNotificationSettings({ ...rest, everyMinutes: everyHours * 60 });
  }
  return isValidWordNotificationSettings(value) ? value : undefined;
}

export function isValidWordNotificationSettings(value: unknown): value is WordNotificationSettings {
  const v = value as Partial<WordNotificationSettings> | null;
  const hour = (h: unknown) => Number.isInteger(h) && (h as number) >= 0 && (h as number) <= 23;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.enabled === 'boolean' &&
    Array.isArray(v.deckIds) &&
    v.deckIds.every((id) => typeof id === 'string') &&
    typeof v.favorites === 'boolean' &&
    WORD_EVERY_MINUTES.includes(v.everyMinutes as WordEveryMinutes) &&
    hour(v.startHour) &&
    hour(v.endHour) &&
    (v.startHour as number) <= (v.endHour as number)
  );
}

/** When notifications may come: every `everyMinutes`, from `startHour`:00 to `endHour`:00. */
export type DayWindow = { everyMinutes: number; startHour: number; endHour: number };

export type NotificationWord = {
  id: string;
  term: string;
  translation: string;
  example: string | null;
};

/** Notifications per day for these settings (whatever the cap). */
export function wordsPerDay(settings: DayWindow): number {
  return Math.floor(((settings.endHour - settings.startHour) * 60) / settings.everyMinutes) + 1;
}

/**
 * Where the round of words is: the slots up to `after` (ms since epoch) showed the words before
 * `index` (counted across rounds). `after` is null while word notifications are paused.
 */
export type WordCursor = { index: number; after: number | null };

export function isValidWordCursor(value: unknown): value is WordCursor {
  const v = value as Partial<WordCursor> | null;
  return (
    typeof v === 'object' &&
    v !== null &&
    Number.isInteger(v.index) &&
    (v.index as number) >= 0 &&
    (v.after === null || typeof v.after === 'number')
  );
}

/** The notification times after `after`: every `everyMinutes` inside the hours, at most `max`. */
export function wordSlotsAfter(after: Date, settings: DayWindow, max: number): Date[] {
  const slots: Date[] = [];
  for (let day = 0; day < MAX_PLAN_DAYS && slots.length < max; day += 1) {
    for (
      let minute = settings.startHour * 60;
      minute <= settings.endHour * 60 && slots.length < max;
      minute += settings.everyMinutes
    ) {
      const at = new Date(after.getFullYear(), after.getMonth(), after.getDate() + day, 0, minute);
      if (at > after) slots.push(at);
    }
  }
  return slots;
}

/**
 * Moves the cursor past the notifications that fired since it was last moved: the slots between
 * `after` and `now`, but no more than the `planned` ones (if the plan ran out, the words after it
 * were never shown, so the round goes on from there). A paused or missing cursor starts at `now`.
 */
export function advanceWordCursor(
  cursor: WordCursor | null,
  now: Date,
  settings: DayWindow,
  planned: number,
): WordCursor {
  if (!cursor) return { index: 0, after: now.getTime() };
  if (cursor.after === null) return { index: cursor.index, after: now.getTime() };
  const fired = wordSlotsAfter(new Date(cursor.after), settings, planned).filter((at) => at <= now);
  if (fired.length === 0) return cursor;
  if (fired.length >= planned) return { index: cursor.index + planned, after: now.getTime() };
  return { index: cursor.index + fired.length, after: fired[fired.length - 1].getTime() };
}

/**
 * The next notifications after `now`, the first one showing word `cursor.index`. Round `r` is the
 * words shuffled with `rngFor(r)`, so every word comes once per round; `words` must be in a
 * stable order.
 */
export function planWordNotifications(
  now: Date,
  settings: WordNotificationSettings,
  words: readonly NotificationWord[],
  rngFor: (round: number) => Rng,
  cursor: WordCursor,
  max = MAX_WORD_NOTIFICATIONS,
): { at: Date; word: NotificationWord }[] {
  if (!settings.enabled || words.length === 0) return [];
  const rounds = new Map<number, NotificationWord[]>();
  return wordSlotsAfter(now, settings, max).map((at, k) => {
    const index = cursor.index + k;
    const round = Math.floor(index / words.length);
    let order = rounds.get(round);
    if (!order) {
      order = shuffle(words, rngFor(round));
      rounds.set(round, order);
    }
    return { at, word: order[index - round * words.length] };
  });
}

/** Notification text: the word as title; translation (and example) as body. */
export function wordNotificationContent(word: NotificationWord) {
  return {
    title: `💡 ${word.term}`,
    body: word.example ? `${word.translation} — ${word.example}` : word.translation,
  };
}
