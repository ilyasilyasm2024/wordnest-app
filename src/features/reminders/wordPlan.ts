/**
 * Word notifications (pure): every few hours inside the user's active hours, a notification
 * shows one word from the chosen decks / favorites, so the words stay in mind during the day.
 * Words go round in a shuffled order without repeats until all have been shown.
 */
import { shuffle, type Rng } from '@/lib/random';

/** How often a word shows up, in minutes. */
export const WORD_EVERY_MINUTES = [2, 5, 7, 10, 15, 20, 30, 45, 60, 120, 180, 240, 360] as const;
export type WordEveryMinutes = (typeof WORD_EVERY_MINUTES)[number];

/**
 * Phones keep a limited number of pending notifications (iOS: 64 for the whole app; Android
 * allows many more). With short intervals the plan covers fewer hours and is refilled each time
 * the app is opened.
 */
export const MAX_WORD_NOTIFICATIONS = 40;
export const MAX_WORD_NOTIFICATIONS_ANDROID = 200;
export const WORD_PLAN_DAYS = 3;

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

export type NotificationWord = {
  id: string;
  term: string;
  translation: string;
  example: string | null;
};

/**
 * The notification times: every `everyMinutes` from `startHour`:00 to `endHour`:00 each day,
 * after `now`, at most `max`.
 */
export function wordSlots(
  now: Date,
  settings: Pick<WordNotificationSettings, 'everyMinutes' | 'startHour' | 'endHour'>,
  days = WORD_PLAN_DAYS,
  max = MAX_WORD_NOTIFICATIONS,
): Date[] {
  const slots: Date[] = [];
  for (let day = 0; day < days && slots.length < max; day += 1) {
    for (
      let minute = settings.startHour * 60;
      minute <= settings.endHour * 60 && slots.length < max;
      minute += settings.everyMinutes
    ) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, 0, minute);
      if (at > now) slots.push(at);
    }
  }
  return slots;
}

/** Notifications per day for these settings (whatever the cap). */
export function wordsPerDay(
  settings: Pick<WordNotificationSettings, 'everyMinutes' | 'startHour' | 'endHour'>,
): number {
  return Math.floor(((settings.endHour - settings.startHour) * 60) / settings.everyMinutes) + 1;
}

/**
 * A slot's place in one endless count of slots (day after day), so the same time always gets the
 * same number, whenever the plan is made.
 */
export function slotNumber(
  at: Date,
  settings: Pick<WordNotificationSettings, 'everyMinutes' | 'startHour' | 'endHour'>,
): number {
  const day = Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) / 86_400_000;
  const minute = at.getHours() * 60 + at.getMinutes() - settings.startHour * 60;
  return day * wordsPerDay(settings) + Math.floor(minute / settings.everyMinutes);
}

/**
 * Pairs each slot with a word. Words go round in shuffled rounds (no repeat before every word was
 * shown); round `r` is shuffled with `rngFor(r)`. The word of a slot depends only on its number,
 * so re-planning (opening the app, studying) keeps going instead of starting the round again.
 */
export function planWordNotifications(
  now: Date,
  settings: WordNotificationSettings,
  words: readonly NotificationWord[],
  rngFor: (round: number) => Rng,
  max = MAX_WORD_NOTIFICATIONS,
): { at: Date; word: NotificationWord }[] {
  if (!settings.enabled || words.length === 0) return [];
  const rounds = new Map<number, NotificationWord[]>();
  const roundOrder = (round: number) => {
    let order = rounds.get(round);
    if (!order) {
      order = shuffle(words, rngFor(round));
      rounds.set(round, order);
    }
    return order;
  };
  return wordSlots(now, settings, WORD_PLAN_DAYS, max).map((at) => {
    const number = slotNumber(at, settings);
    const round = Math.floor(number / words.length);
    return { at, word: roundOrder(round)[number - round * words.length] };
  });
}

/** Notification text: the word as title; translation (and example) as body. */
export function wordNotificationContent(word: NotificationWord) {
  return {
    title: `💡 ${word.term}`,
    body: word.example ? `${word.translation} — ${word.example}` : word.translation,
  };
}
