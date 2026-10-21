import { count, isNull } from 'drizzle-orm';

import { decks } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { getSetting, setSetting } from '@/features/settings/repository';
import { STARTER_DECKS, type StarterTarget } from '@/features/starter/decks';
import { addStarterDeck } from '@/features/starter/repository';

/** First launch only: not done yet and no decks (people updating from an older version skip it). */
export function shouldOpenOnboarding(db: AppDatabase): boolean {
  if (getSetting(db, 'onboardingDone')) return false;
  const row = db.select({ n: count() }).from(decks).where(isNull(decks.deletedAt)).get();
  return (row?.n ?? 0) === 0;
}

export type OnboardingChoices = {
  dailyGoal: number;
  /** Translation language of the starter deck to add, or null for none. */
  starter: StarterTarget | null;
  uiLanguage: string;
};

/** Saves the choices, adds the starter deck if wanted, and never opens the intro by itself again. */
export function completeOnboarding(db: AppDatabase, choices: OnboardingChoices, now: Date) {
  return db.transaction((tx) => {
    setSetting(tx, 'dailyGoal', choices.dailyGoal, now);
    setSetting(tx, 'onboardingDone', true, now);
    if (!choices.starter) return null;
    return addStarterDeck(tx, STARTER_DECKS[0], choices.starter, choices.uiLanguage, now).deck;
  });
}

export function skipOnboarding(db: AppDatabase, now: Date): void {
  setSetting(db, 'onboardingDone', true, now);
}
