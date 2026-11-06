import { and, asc, eq, inArray, isNull, or } from 'drizzle-orm';

import { cards, decks } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { getDueDates } from '@/features/stats/repository';
import { forecast } from '@/features/stats/stats';
import { getDailyProgress } from '@/features/streak/repository';

import { PLAN_DAYS, type PlanInput } from './plan';
import type { NotificationWord } from './wordPlan';

/** What the reminder plan needs from the database, at `now`. */
export function getReminderInput(db: AppDatabase, now: Date): Omit<PlanInput, 'time'> {
  const progress = getDailyProgress(db, now);
  return {
    now,
    goalMetToday: progress.goalMet,
    streak: progress.currentStreak,
    duePerDay: forecast(getDueDates(db), now, PLAN_DAYS).map((day) => day.count),
  };
}

/** Live words from the chosen decks and/or the favorites, for word notifications. */
export function getWordPool(
  db: AppDatabase,
  source: { deckIds: readonly string[]; favorites: boolean },
): NotificationWord[] {
  const fromDecks = source.deckIds.length ? inArray(cards.deckId, [...source.deckIds]) : undefined;
  const favorites = source.favorites ? eq(cards.isFavorite, true) : undefined;
  if (!fromDecks && !favorites) return [];
  return (
    db
      .select({
        id: cards.id,
        term: cards.term,
        translation: cards.translation,
        example: cards.example,
      })
      .from(cards)
      .innerJoin(decks, eq(decks.id, cards.deckId))
      .where(and(isNull(cards.deletedAt), isNull(decks.deletedAt), or(fromDecks, favorites)))
      // A stable order, so a round shuffles the same way each time the plan is made.
      .orderBy(asc(cards.id))
      .all()
  );
}
