import { and, count, desc, eq, isNotNull, isNull, ne, notExists, sql } from 'drizzle-orm';

import {
  cardProgress,
  cards,
  decks,
  type Card,
  type Direction,
  type StudyDirection,
} from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { newId } from '@/lib/id';
import { normalizeForCompare } from '@/lib/text';

import { normalizeCardInput, type CardInput } from './validation';

const liveCard = (id: string) => and(eq(cards.id, id), isNull(cards.deletedAt));

/** Live cards of a live deck, newest first (rowid breaks ties within the same millisecond). */
export function listCards(db: AppDatabase, deckId: string): Card[] {
  return db
    .select({ card: cards })
    .from(cards)
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(and(eq(cards.deckId, deckId), isNull(cards.deletedAt), isNull(decks.deletedAt)))
    .orderBy(desc(cards.createdAt), desc(sql`${cards}.rowid`))
    .all()
    .map(({ card }) => card);
}

export function getCard(db: AppDatabase, id: string): Card | undefined {
  return db.select().from(cards).where(liveCard(id)).get();
}

/** The progress directions a deck's study direction needs. */
export function directionsFor(studyDirection: StudyDirection): Direction[] {
  if (studyDirection === 'both') return ['forward', 'reverse'];
  return [studyDirection];
}

const newProgressRow = (cardId: string, direction: Direction, now: Date) => ({
  id: newId(),
  cardId,
  direction,
  state: 'new' as const,
  dueAt: now,
  createdAt: now,
  updatedAt: now,
});

/**
 * Creates a card and a scheduling row (new, due immediately) for each direction its deck studies.
 */
export function createCard(db: AppDatabase, deckId: string, input: CardInput, now: Date): Card {
  const values = normalizeCardInput(input);
  return db.transaction((tx) => {
    const deck = tx
      .select({ dir: decks.studyDirection })
      .from(decks)
      .where(eq(decks.id, deckId))
      .get();
    const card = tx
      .insert(cards)
      .values({ id: newId(), deckId, ...values, createdAt: now, updatedAt: now })
      .returning()
      .get();
    for (const direction of directionsFor(deck?.dir ?? 'forward')) {
      tx.insert(cardProgress)
        .values(newProgressRow(card.id, direction, now))
        .run();
    }
    return card;
  });
}

/**
 * Adds missing scheduling rows for the directions the deck now studies (e.g. after enabling
 * "both"). Idempotent; never deletes rows, so switching a direction off keeps its history.
 */
export function ensureProgressRows(db: AppDatabase, deckId: string, now: Date): number {
  const deck = db
    .select({ dir: decks.studyDirection })
    .from(decks)
    .where(eq(decks.id, deckId))
    .get();
  if (!deck) return 0;
  let created = 0;
  for (const direction of directionsFor(deck.dir)) {
    const missing = db
      .select({ id: cards.id })
      .from(cards)
      .where(
        and(
          eq(cards.deckId, deckId),
          isNull(cards.deletedAt),
          notExists(
            db
              .select({ one: sql`1` })
              .from(cardProgress)
              .where(and(eq(cardProgress.cardId, cards.id), eq(cardProgress.direction, direction))),
          ),
        ),
      )
      .all();
    if (missing.length > 0) {
      db.insert(cardProgress)
        .values(missing.map(({ id }) => newProgressRow(id, direction, now)))
        .run();
      created += missing.length;
    }
  }
  return created;
}

export function updateCard(
  db: AppDatabase,
  id: string,
  input: CardInput,
  now: Date,
): Card | undefined {
  return db
    .update(cards)
    .set({ ...normalizeCardInput(input), updatedAt: now })
    .where(liveCard(id))
    .returning()
    .get();
}

/** Soft delete: hidden from lists and study, history kept. */
export function deleteCard(db: AppDatabase, id: string, now: Date): void {
  db.update(cards).set({ deletedAt: now, updatedAt: now }).where(liveCard(id)).run();
}

/**
 * Another live card in the deck with the same term (case/whitespace-insensitive), if any.
 * Used for a non-blocking "already in this deck" warning.
 */
export function findDuplicate(
  db: AppDatabase,
  deckId: string,
  term: string,
  excludeCardId?: string,
): Card | undefined {
  const target = normalizeForCompare(term);
  if (!target) return undefined;
  const candidates = db
    .select()
    .from(cards)
    .where(
      and(
        eq(cards.deckId, deckId),
        isNull(cards.deletedAt),
        excludeCardId ? ne(cards.id, excludeCardId) : undefined,
      ),
    )
    .all();
  return candidates.find((card) => normalizeForCompare(card.term) === target);
}

/** Live cards in live decks — of one deck, or of every deck when `deckId` is undefined. */
export function countCards(db: AppDatabase, deckId?: string): number {
  const row = db
    .select({ total: count() })
    .from(cards)
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(
      and(
        isNull(cards.deletedAt),
        isNull(decks.deletedAt),
        deckId ? eq(cards.deckId, deckId) : undefined,
      ),
    )
    .get();
  return row?.total ?? 0;
}

/** Live cards of one deck, or of every live deck when `deckId` is undefined (any order). */
export function listCardsInScope(db: AppDatabase, deckId?: string): Card[] {
  return db
    .select({ card: cards })
    .from(cards)
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(
      and(
        isNull(cards.deletedAt),
        isNull(decks.deletedAt),
        deckId ? eq(cards.deckId, deckId) : undefined,
      ),
    )
    .all()
    .map(({ card }) => card);
}

/**
 * Every picture referenced by a card, deleted ones included (a soft-deleted card can be restored,
 * so its picture must stay). Used to clean up unreferenced files.
 */
export function listReferencedImages(db: AppDatabase): string[] {
  return db
    .select({ uri: cards.imageUri })
    .from(cards)
    .where(isNotNull(cards.imageUri))
    .all()
    .map((row) => row.uri as string);
}

/** Stars or unstars a word. */
export function setFavorite(db: AppDatabase, id: string, favorite: boolean, now: Date): void {
  db.update(cards).set({ isFavorite: favorite, updatedAt: now }).where(eq(cards.id, id)).run();
}
