import { eq } from 'drizzle-orm';

import { settings, STUDY_MODES, type StudyMode } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import {
  DEFAULT_DIFFICULTY_SETTINGS,
  isValidDifficultySettings,
  type DifficultySettings,
} from '@/features/study/difficulty';
import { isValidOwnKeySettings, type OwnKeySettings } from '@/features/ai/ownKey';
import {
  DEFAULT_WORD_NOTIFICATIONS,
  isValidWordCursor,
  parseWordNotificationSettings,
  type WordCursor,
  type WordNotificationSettings,
} from '@/features/reminders/wordPlan';
import { LANGUAGE_PREFERENCES, type LanguagePreference } from '@/i18n/language';
import { SPEECH_RATES, type SpeechRate } from '@/lib/speechLanguage';
import {
  DEFAULT_LEITNER_DAYS,
  isValidLeitnerDays,
  LEITNER_UNITS,
  type LeitnerUnit,
} from '@/features/study/scheduler/leitner';
import type { ThemePreference } from '@/theme';

const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

export type MemorizationSettings = {
  method: 'sm2' | 'leitner';
  /** The 7 box intervals, in `leitnerUnit` (days unless changed). */
  leitnerDays: number[];
  leitnerUnit?: LeitnerUnit;
};

/** Bounds for the number settings (the Settings steppers use them too). */
export const DAILY_GOAL_RANGE = { min: 5, max: 500, step: 5 } as const;
export const NEW_CARDS_RANGE = { min: 0, max: 200, step: 1 } as const;

const wholeIn =
  (range: { min: number; max: number }) =>
  (value: unknown): number | undefined =>
    Number.isInteger(value) && (value as number) >= range.min && (value as number) <= range.max
      ? (value as number)
      : undefined;

/** Every setting: its default and a validator for values read back from storage. */
const definitions = {
  themePreference: {
    default: 'system' as ThemePreference,
    parse: (value: unknown): ThemePreference | undefined =>
      THEME_PREFERENCES.find((option) => option === value),
  },
  /** UI language: follow the device or a fixed language. */
  language: {
    default: 'system' as LanguagePreference,
    parse: (value: unknown): LanguagePreference | undefined =>
      LANGUAGE_PREFERENCES.find((option) => option === value),
  },
  /** Answers per day to reach the daily goal. */
  dailyGoal: {
    default: 20 as number,
    parse: wholeIn(DAILY_GOAL_RANGE),
  },
  /** New words introduced per study session in each deck (copied to every deck, used for new decks). */
  newCardsPerDay: {
    default: 7 as number,
    parse: wholeIn(NEW_CARDS_RANGE),
  },
  /** The first-launch introduction was completed or skipped. */
  onboardingDone: {
    default: false as boolean,
    parse: (value: unknown): boolean | undefined =>
      typeof value === 'boolean' ? value : undefined,
  },
  /** How far the round of word notifications got (see `advanceWordCursor`). */
  wordCursor: {
    default: null as WordCursor | null,
    parse: (value: unknown): WordCursor | null | undefined =>
      value === null || isValidWordCursor(value) ? value : undefined,
  },
  /** Starter decks added before the articles ("la pomme") got them (runs once). */
  starterArticlesRefreshed: {
    default: false as boolean,
    parse: (value: unknown): boolean | undefined =>
      typeof value === 'boolean' ? value : undefined,
  },
  /** Starter decks added by the 1.3.0 store build got their missing pictures (runs once). */
  starterImagesRestored: {
    default: false as boolean,
    parse: (value: unknown): boolean | undefined =>
      typeof value === 'boolean' ? value : undefined,
  },
  /** AI with the user's own API key: provider and model (the key is in secure storage). */
  aiOwnKey: {
    default: null as OwnKeySettings,
    parse: (value: unknown): OwnKeySettings | undefined =>
      value === null ? null : isValidOwnKeySettings(value) ? value : undefined,
  },
  /** Word notifications: decks / favorites, how often and during which hours. */
  wordNotifications: {
    default: DEFAULT_WORD_NOTIFICATIONS as WordNotificationSettings,
    parse: parseWordNotificationSettings,
  },
  /** How words are scheduled: SM-2 (adapts to each answer) or Leitner boxes (user intervals). */
  memorization: {
    default: {
      method: 'sm2',
      leitnerDays: [...DEFAULT_LEITNER_DAYS],
      leitnerUnit: 'days',
    } as MemorizationSettings,
    parse: (value: unknown): MemorizationSettings | undefined => {
      const v = value as Partial<MemorizationSettings> | null;
      if (!v || typeof v !== 'object') return undefined;
      if (v.method !== 'sm2' && v.method !== 'leitner') return undefined;
      if (v.leitnerUnit !== undefined && !LEITNER_UNITS.includes(v.leitnerUnit)) return undefined;
      return isValidLeitnerDays(v.leitnerDays)
        ? { method: v.method, leitnerDays: v.leitnerDays, leitnerUnit: v.leitnerUnit ?? 'days' }
        : undefined;
    },
  },
  /** Latest version the user answered "Later" to (the optional update prompt stays quiet). */
  updateDismissedVersion: {
    default: '' as string,
    parse: (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined),
  },
  /** Daily study reminder on/off (turning it on asks for notification permission). */
  reminderEnabled: {
    default: false as boolean,
    parse: (value: unknown): boolean | undefined =>
      typeof value === 'boolean' ? value : undefined,
  },
  /** Local time of the daily reminder. */
  reminderTime: {
    default: { hour: 19, minute: 0 } as { hour: number; minute: number },
    parse: (value: unknown): { hour: number; minute: number } | undefined => {
      const time = value as { hour?: unknown; minute?: unknown } | null;
      if (!time || typeof time !== 'object') return undefined;
      const hour = wholeIn({ min: 0, max: 23 })(time.hour);
      const minute = wholeIn({ min: 0, max: 59 })(time.minute);
      return hour === undefined || minute === undefined ? undefined : { hour, minute };
    },
  },
  /** Last study mode per scope: deck id, or ALL_DECKS_SCOPE for "Study all". */
  lastStudyModes: {
    default: {} as Record<string, StudyMode>,
    parse: (value: unknown): Record<string, StudyMode> | undefined => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
      return Object.fromEntries(
        Object.entries(value).filter(
          (entry): entry is [string, StudyMode] =>
            typeof entry[1] === 'string' && (STUDY_MODES as readonly string[]).includes(entry[1]),
        ),
      );
    },
  },
  /** Difficulty badges: mistakes thresholds, review limits, streak to drop a level. */
  difficulty: {
    default: DEFAULT_DIFFICULTY_SETTINGS as DifficultySettings,
    parse: (value: unknown): DifficultySettings | undefined =>
      isValidDifficultySettings(value) ? value : undefined,
  },
  /** Pronunciation speed. */
  ttsRate: {
    default: 'normal' as SpeechRate,
    parse: (value: unknown): SpeechRate | undefined =>
      typeof value === 'string' && value in SPEECH_RATES ? (value as SpeechRate) : undefined,
  },
  /** Read the prompt aloud automatically when a flashcard appears. */
  ttsAutoPlay: {
    default: false as boolean,
    parse: (value: unknown): boolean | undefined =>
      typeof value === 'boolean' ? value : undefined,
  },
};

/** Settings scope key used for "Study all" (all decks). */
export const ALL_DECKS_SCOPE = '__all__';

export type SettingKey = keyof typeof definitions;
export type SettingValue<K extends SettingKey> = (typeof definitions)[K]['default'];

export const SETTING_DEFAULTS: { [K in SettingKey]: SettingValue<K> } = Object.fromEntries(
  Object.entries(definitions).map(([key, def]) => [key, def.default]),
) as { [K in SettingKey]: SettingValue<K> };

/** Reads a setting; returns its default when missing, unparsable or invalid. */
export function getSetting<K extends SettingKey>(db: AppDatabase, key: K): SettingValue<K> {
  const row = db.select().from(settings).where(eq(settings.key, key)).get();
  if (!row) return definitions[key].default;
  try {
    return definitions[key].parse(JSON.parse(row.value)) ?? definitions[key].default;
  } catch {
    return definitions[key].default;
  }
}

export function setSetting<K extends SettingKey>(
  db: AppDatabase,
  key: K,
  value: SettingValue<K>,
  now: Date,
): void {
  const json = JSON.stringify(value);
  db.insert(settings)
    .values({ key, value: json, updatedAt: now })
    .onConflictDoUpdate({ target: settings.key, set: { value: json, updatedAt: now } })
    .run();
}
