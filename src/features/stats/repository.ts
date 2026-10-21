import { and, desc, eq, gt, isNull, ne, sql } from 'drizzle-orm';

import { cardProgress, cards, decks, reviewLogs } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { liveCardAndDeck } from '@/features/study/repository';

import type { ProgressRow, ReviewRow } from './stats';

export type HardWord = {
  cardId: string;
  deckId: string;
  term: string;
  translation: string;
  lapses: number;
};

export type StatsData = {
  progress: ProgressRow[];
  /** Every answer ever given (also for words deleted since: it's the user's history). */
  reviews: ReviewRow[];
  /** Due dates of studied (not new) scheduling rows, for the forecast. */
  dueDates: Date[];
  hardest: HardWord[];
};

const HARDEST_LIMIT = 10;

/** Everything the Statistics screen needs, for one deck or all decks. */
export function getStatsData(db: AppDatabase, deckId?: string): StatsData {
  const inDeck = deckId ? eq(cards.deckId, deckId) : undefined;
  const active = db
    .select({
      cardId: cardProgress.cardId,
      state: cardProgress.state,
      intervalDays: cardProgress.intervalDays,
      dueAt: cardProgress.dueAt,
    })
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(and(liveCardAndDeck, inDeck))
    .all();

  const reviews = db
    .select({ reviewedAt: reviewLogs.reviewedAt, rating: reviewLogs.rating, deckId: cards.deckId })
    .from(reviewLogs)
    .innerJoin(cards, eq(cards.id, reviewLogs.cardId))
    .where(inDeck)
    .all();

  const lapses = sql<number>`sum(${cardProgress.lapses})`;
  const hardest = db
    .select({
      cardId: cards.id,
      deckId: cards.deckId,
      term: cards.term,
      translation: cards.translation,
      lapses,
    })
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(and(liveCardAndDeck, inDeck))
    .groupBy(cards.id)
    .having(gt(lapses, 0))
    .orderBy(desc(lapses), cards.term)
    .limit(HARDEST_LIMIT)
    .all();

  return {
    progress: active.map(({ cardId, state, intervalDays }) => ({ cardId, state, intervalDays })),
    reviews,
    dueDates: active.filter((row) => row.state !== 'new').map((row) => row.dueAt),
    hardest,
  };
}

/** Due dates of studied (not new) scheduling rows in directions decks study. */
export function getDueDates(db: AppDatabase): Date[] {
  return db
    .select({ dueAt: cardProgress.dueAt })
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(and(liveCardAndDeck, ne(cardProgress.state, 'new')))
    .all()
    .map((row) => row.dueAt);
}

/** Live decks that have at least one card, for the deck filter. */
export function listStatsDecks(db: AppDatabase) {
  return db
    .selectDistinct({ id: decks.id, name: decks.name })
    .from(decks)
    .innerJoin(cards, and(eq(cards.deckId, decks.id), isNull(cards.deletedAt)))
    .where(isNull(decks.deletedAt))
    .orderBy(decks.name)
    .all();
}
