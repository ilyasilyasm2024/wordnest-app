import { and, asc, count, eq, gt, gte, inArray, isNull, lte, min, ne, or, sql } from 'drizzle-orm';

import {
  cardProgress,
  cards,
  cardTags,
  decks,
  reviewLogs,
  type Direction,
  type Rating,
  type StudyMode,
} from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { startOfLocalDay } from '@/lib/dates';
import { newId } from '@/lib/id';

import type { SchedulingState } from './scheduler';
import { difficultyLevel, type DifficultyLevel, type DifficultySettings } from './difficulty';
import { buildQueue, type QueueItem } from './session';

/** Which cards to study: one deck or every deck, optionally only cards with a tag. */
export type StudyScope = {
  deckId?: string;
  tagId?: string;
  /** Only reviews of words already studied, or only new words (default: both). */
  only?: 'due' | 'new';
};

/**
 * Live card in a live deck, in a direction the deck currently studies (rows of a switched-off
 * direction are kept with their history but leave the queues).
 */
export const liveCardAndDeck = and(
  isNull(cards.deletedAt),
  isNull(decks.deletedAt),
  or(
    and(eq(cardProgress.direction, 'forward'), inArray(decks.studyDirection, ['forward', 'both'])),
    and(eq(cardProgress.direction, 'reverse'), inArray(decks.studyDirection, ['reverse', 'both'])),
  ),
);

/** Live card in a live deck (for queries that don't involve scheduling rows). */
const liveCardOnly = and(isNull(cards.deletedAt), isNull(decks.deletedAt));
const withTag = (tagId: string | undefined) =>
  tagId
    ? sql`exists (select 1 from ${cardTags} where ${cardTags.cardId} = ${cards.id} and ${cardTags.tagId} = ${tagId})`
    : undefined;

const inScope = (scope: StudyScope) =>
  and(scope.deckId ? eq(cards.deckId, scope.deckId) : undefined, withTag(scope.tagId));

const itemColumns = {
  progressId: cardProgress.id,
  cardId: cardProgress.cardId,
  direction: cardProgress.direction,
  state: cardProgress.state,
};

const toItem = (row: { progressId: string; cardId: string; direction: Direction; state: string }) =>
  ({
    progressId: row.progressId,
    cardId: row.cardId,
    direction: row.direction,
    isNew: row.state === 'new',
  }) satisfies QueueItem;

/** Already-studied cards due at `now`, oldest due first. */
export function getDueItems(db: AppDatabase, scope: StudyScope, now: Date): QueueItem[] {
  return db
    .select(itemColumns)
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(
      and(
        liveCardAndDeck,
        inScope(scope),
        ne(cardProgress.state, 'new'),
        lte(cardProgress.dueAt, now),
      ),
    )
    .orderBy(asc(cardProgress.dueAt), asc(sql`${cardProgress}.rowid`))
    .all()
    .map(toItem);
}

/**
 * Words to practise now, whatever their schedule: already-studied ones that come back soonest,
 * then new ones (for "Practice anyway").
 */
export function getPracticeItems(
  db: AppDatabase,
  scope: StudyScope,
  limit: number,
  cardIds?: readonly string[],
): QueueItem[] {
  if (cardIds && cardIds.length === 0) return [];
  return db
    .select(itemColumns)
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(
      and(liveCardAndDeck, inScope(scope), cardIds ? inArray(cards.id, [...cardIds]) : undefined),
    )
    .orderBy(
      sql`case when ${cardProgress.state} = 'new' then 1 else 0 end`,
      asc(cardProgress.dueAt),
      asc(sql`${cardProgress}.rowid`),
    )
    .limit(limit)
    .all()
    .map(toItem);
}

/** Never-studied cards of a deck (optionally with a tag), oldest card first. */
export function getNewItems(
  db: AppDatabase,
  deckId: string,
  limit: number,
  tagId?: string,
): QueueItem[] {
  if (limit <= 0) return [];
  return db
    .select(itemColumns)
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(
      and(liveCardAndDeck, eq(cards.deckId, deckId), withTag(tagId), eq(cardProgress.state, 'new')),
    )
    .orderBy(asc(cards.createdAt), asc(sql`${cards}.rowid`), asc(cardProgress.direction))
    .limit(limit)
    .all()
    .map(toItem);
}

/** Cards of the deck whose very first review happened today (local day of `now`). */
export function countIntroducedToday(db: AppDatabase, deckId: string, now: Date): number {
  const firstReviews = db
    .select({ first: sql<number>`min(${reviewLogs.reviewedAt})`.as('first') })
    .from(reviewLogs)
    .innerJoin(cards, eq(cards.id, reviewLogs.cardId))
    .where(eq(cards.deckId, deckId))
    .groupBy(reviewLogs.cardId, reviewLogs.direction)
    .as('first_reviews');
  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(firstReviews)
    .where(gte(firstReviews.first, startOfLocalDay(now).getTime()))
    .get();
  return row?.count ?? 0;
}

/**
 * How many new cards one study session of the deck introduces. There is no daily cap: the next
 * session brings the next batch. (Stored in the `new_cards_per_day` column, kept for sync.)
 */
export function newCardsPerSession(db: AppDatabase, deckId: string): number {
  const deck = db
    .select({ limit: decks.newCardsPerDay })
    .from(decks)
    .where(eq(decks.id, deckId))
    .get();
  return deck ? Math.max(0, deck.limit) : 0;
}

/** The study queue for a scope: due reviews, then each deck's allowed new cards. */
export function getStudyQueue(db: AppDatabase, scope: StudyScope, now: Date): QueueItem[] {
  const deckIds = scope.deckId
    ? [scope.deckId]
    : db
        .select({ id: decks.id })
        .from(decks)
        .where(isNull(decks.deletedAt))
        .orderBy(asc(decks.createdAt), asc(sql`${decks}.rowid`))
        .all()
        .map((deck) => deck.id);
  const fresh =
    scope.only === 'due'
      ? []
      : deckIds.flatMap((id) => getNewItems(db, id, newCardsPerSession(db, id), scope.tagId));
  const due = scope.only === 'new' ? [] : getDueItems(db, scope, now);
  return buildQueue(due, fresh, fresh.length);
}

export type StudyCounts = { due: number; new: number };

/**
 * Per live deck: due reviews and the new cards of the next session (limited by the deck's
 * new words per session). `due + new` equals the size of that deck's study queue.
 */
export function getStudyCountsByDeck(db: AppDatabase, now: Date): Record<string, StudyCounts> {
  const liveDecks = db.select({ id: decks.id }).from(decks).where(isNull(decks.deletedAt)).all();
  const grouped = (state: 'due' | 'new') =>
    new Map(
      db
        .select({ deckId: cards.deckId, count: count() })
        .from(cardProgress)
        .innerJoin(cards, eq(cards.id, cardProgress.cardId))
        .innerJoin(decks, eq(decks.id, cards.deckId))
        .where(
          and(
            liveCardAndDeck,
            state === 'new'
              ? eq(cardProgress.state, 'new')
              : and(ne(cardProgress.state, 'new'), lte(cardProgress.dueAt, now)),
          ),
        )
        .groupBy(cards.deckId)
        .all()
        .map((row) => [row.deckId, row.count]),
    );
  const due = grouped('due');
  const fresh = grouped('new');
  return Object.fromEntries(
    liveDecks.map(({ id }) => [
      id,
      {
        due: due.get(id) ?? 0,
        new: Math.min(fresh.get(id) ?? 0, newCardsPerSession(db, id)),
      },
    ]),
  );
}

/** Totals over every deck. */
export function getTotalStudyCounts(db: AppDatabase, now: Date): StudyCounts {
  return Object.values(getStudyCountsByDeck(db, now)).reduce(
    (total, counts) => ({ due: total.due + counts.due, new: total.new + counts.new }),
    { due: 0, new: 0 },
  );
}

export type StudyOutlook = {
  /** Live cards in live decks. */
  totalCards: number;
  /** Next moment a studied card becomes due (after `now`), if any. */
  nextDueAt: Date | null;
  /** New cards beyond what the next session introduces (all of them when the limit is 0). */
  newWaiting: number;
};

/** What lies ahead when nothing is due: explains an empty Review tab. */
export function getStudyOutlook(db: AppDatabase, now: Date): StudyOutlook {
  const base = db
    .select({ total: count() })
    .from(cards)
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(liveCardOnly)
    .get();
  const next = db
    .select({ at: min(cardProgress.dueAt) })
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(and(liveCardAndDeck, ne(cardProgress.state, 'new'), gt(cardProgress.dueAt, now)))
    .get();
  const allNew = db
    .select({ total: count() })
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(and(liveCardAndDeck, eq(cardProgress.state, 'new')))
    .get();
  const allowed = getTotalStudyCounts(db, now).new;
  return {
    totalCards: base?.total ?? 0,
    nextDueAt: next?.at ?? null,
    newWaiting: Math.max(0, (allNew?.total ?? 0) - allowed),
  };
}

export function getSchedulingState(
  db: AppDatabase,
  progressId: string,
): SchedulingState | undefined {
  return db
    .select({
      state: cardProgress.state,
      easeFactor: cardProgress.easeFactor,
      intervalDays: cardProgress.intervalDays,
      repetitions: cardProgress.repetitions,
      lapses: cardProgress.lapses,
      dueAt: cardProgress.dueAt,
      lastReviewedAt: cardProgress.lastReviewedAt,
    })
    .from(cardProgress)
    .where(eq(cardProgress.id, progressId))
    .get();
}

export type ReviewToSave = {
  progressId: string;
  cardId: string;
  direction: Direction;
  next: SchedulingState;
  mode: StudyMode;
  rating: Rating;
  reviewedAt: Date;
  prevIntervalDays: number;
  newIntervalDays: number;
  durationMs: number;
};

/**
 * "Mark as mastered": every direction of the word goes straight to the top (Leitner box 7,
 * `repetitions` = 7) with the given interval. Not a review, so nothing is logged.
 */
export function markMastered(
  db: AppDatabase,
  cardId: string,
  intervalDays: number,
  now: Date,
): void {
  db.update(cardProgress)
    .set({
      state: 'review',
      repetitions: 7,
      intervalDays,
      dueAt: new Date(now.getTime() + intervalDays * 86_400_000),
      lastReviewedAt: now,
      updatedAt: now,
    })
    .where(eq(cardProgress.cardId, cardId))
    .run();
}

/** Stores an answer: new scheduling state + review log, atomically. */
export function saveReview(db: AppDatabase, review: ReviewToSave): void {
  db.transaction((tx) => {
    tx.update(cardProgress)
      .set({ ...review.next, updatedAt: review.reviewedAt })
      .where(eq(cardProgress.id, review.progressId))
      .run();
    tx.insert(reviewLogs)
      .values({
        id: newId(),
        cardId: review.cardId,
        direction: review.direction,
        mode: review.mode,
        rating: review.rating,
        reviewedAt: review.reviewedAt,
        prevIntervalDays: review.prevIntervalDays,
        newIntervalDays: review.newIntervalDays,
        durationMs: review.durationMs,
      })
      .run();
  });
}

/** A card's ratings across all modes and directions, oldest first. */
export function getCardRatings(db: AppDatabase, cardId: string): Rating[] {
  return db
    .select({ rating: reviewLogs.rating })
    .from(reviewLogs)
    .where(eq(reviewLogs.cardId, cardId))
    .orderBy(asc(reviewLogs.reviewedAt), asc(sql`${reviewLogs}.rowid`))
    .all()
    .map((row) => row.rating);
}

/** Difficulty level of every live card (of one deck, or all decks) that has a badge. */
export function getDifficultyLevels(
  db: AppDatabase,
  settings: DifficultySettings,
  deckId?: string,
): Map<string, DifficultyLevel> {
  const rows = db
    .select({ cardId: reviewLogs.cardId, rating: reviewLogs.rating })
    .from(reviewLogs)
    .innerJoin(cards, eq(cards.id, reviewLogs.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(and(liveCardOnly, deckId ? eq(cards.deckId, deckId) : undefined))
    .orderBy(asc(reviewLogs.reviewedAt), asc(sql`${reviewLogs}.rowid`))
    .all();
  const history = new Map<string, Rating[]>();
  for (const { cardId, rating } of rows) {
    history.set(cardId, [...(history.get(cardId) ?? []), rating]);
  }
  const levels = new Map<string, DifficultyLevel>();
  for (const [cardId, ratings] of history) {
    const level = difficultyLevel(ratings, settings);
    if (level > 0) levels.set(cardId, level);
  }
  return levels;
}

/** Earliest due date among a card's scheduling rows (both directions). */
export function getCardNextDue(db: AppDatabase, cardId: string): Date | null {
  const row = db
    .select({ at: min(cardProgress.dueAt) })
    .from(cardProgress)
    .where(eq(cardProgress.cardId, cardId))
    .get();
  return row?.at ?? null;
}

/** For each live deck: when its next review comes (earliest due date after `now`), if any. */
export function getNextDueByDeck(db: AppDatabase, now: Date): Record<string, Date> {
  const rows = db
    .select({ deckId: cards.deckId, next: sql<number>`min(${cardProgress.dueAt})` })
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(and(liveCardAndDeck, ne(cardProgress.state, 'new'), gt(cardProgress.dueAt, now)))
    .groupBy(cards.deckId)
    .all();
  return Object.fromEntries(rows.map((row) => [row.deckId, new Date(Number(row.next))]));
}
