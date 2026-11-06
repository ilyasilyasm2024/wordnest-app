/**
 * Word notifications (pure): every few minutes or hours inside the user's active hours, a
 * notification shows one word from the chosen decks / favorites, so the words stay in mind.
 * Each time of the day is a notification that repeats every day, so they keep coming even when
 * the app is not opened for days; opening it moves on to the next words. Words go round in a
 * shuffled order without repeats until all have been shown.
 */
import { shuffle, type Rng } from '@/lib/random';

/** How often a word shows up, in minutes. */
export const WORD_EVERY_MINUTES = [2, 5, 7, 10, 15, 20, 30, 45, 60, 120, 180, 240, 360] as const;
export type WordEveryMinutes = (typeof WORD_EVERY_MINUTES)[number];

/**
 * Phones keep a limited number of scheduled notifications (iOS: 64 for the whole app; Android:
 * 500 alarms per app). One daily notification per time of the day must fit, with room for the
 * study reminders: when the chosen interval needs more, it is stretched (see `effectiveEveryMinutes`).
 */
export const MAX_WORD_NOTIFICATIONS = 40;
export const MAX_WORD_NOTIFICATIONS_ANDROID = 400;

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
 * A slot's place in one endless count of slots (day after day), so the same time always gets the
 * same number, whenever the plan is made.
 */
export function slotNumber(at: Date, settings: DayWindow): number {
  const day = Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) / 86_400_000;
  const minute = at.getHours() * 60 + at.getMinutes() - settings.startHour * 60;
  return day * wordsPerDay(settings) + Math.floor(minute / settings.everyMinutes);
}

export type DailyTime = { hour: number; minute: number };

/** The chosen interval, or the smallest multiple of it whose times of the day fit in `max`. */
export function effectiveEveryMinutes(settings: DayWindow, max: number): number {
  let every = settings.everyMinutes;
  while (wordsPerDay({ ...settings, everyMinutes: every }) > max) every += settings.everyMinutes;
  return every;
}

/** The times of the day: every `everyMinutes` from `startHour`:00 to `endHour`:00. */
export function dailyWordTimes(settings: DayWindow): DailyTime[] {
  const times: DailyTime[] = [];
  for (
    let minute = settings.startHour * 60;
    minute <= settings.endHour * 60;
    minute += settings.everyMinutes
  ) {
    times.push({ hour: Math.floor(minute / 60), minute: minute % 60 });
  }
  return times;
}

/**
 * One daily notification per time of the day, each with a word. A time gets the word of its next
 * slot (today if still ahead, else tomorrow). Round `r` is shuffled with `rngFor(r)` and a slot's
 * word depends only on its number, so re-planning (opening the app, studying) keeps going instead
 * of starting the round again.
 */
export function planWordNotifications(
  now: Date,
  settings: WordNotificationSettings,
  words: readonly NotificationWord[],
  rngFor: (round: number) => Rng,
  max = MAX_WORD_NOTIFICATIONS,
): (DailyTime & { word: NotificationWord })[] {
  if (!settings.enabled || words.length === 0) return [];
  const fitted = { ...settings, everyMinutes: effectiveEveryMinutes(settings, max) };
  const rounds = new Map<number, NotificationWord[]>();
  const roundOrder = (round: number) => {
    let order = rounds.get(round);
    if (!order) {
      order = shuffle(words, rngFor(round));
      rounds.set(round, order);
    }
    return order;
  };
  return dailyWordTimes(fitted).map((time) => {
    const today = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      time.hour,
      time.minute,
    );
    const next =
      today > now
        ? today
        : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, time.hour, time.minute);
    const number = slotNumber(next, fitted);
    const round = Math.floor(number / words.length);
    return { ...time, word: roundOrder(round)[number - round * words.length] };
  });
}

/** Notification text: the word as title; translation (and example) as body. */
export function wordNotificationContent(word: NotificationWord) {
  return {
    title: `💡 ${word.term}`,
    body: word.example ? `${word.translation} — ${word.example}` : word.translation,
  };
}
