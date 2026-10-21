import { and, count, desc, eq, isNull, sql } from 'drizzle-orm';

import { cards, decks, type Deck } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { ensureProgressRows } from '@/features/cards/repository';
import { getSetting } from '@/features/settings/repository';
import { newId } from '@/lib/id';

import { normalizeDeckInput, type DeckInput } from './validation';

export type DeckWithCount = Deck & { cardCount: number };

/** Live (not deleted) decks, newest first (rowid breaks ties), each with its live card count. */
export function listDecks(db: AppDatabase): DeckWithCount[] {
  return db
    .select({
      deck: decks,
      cardCount: count(cards.id),
    })
    .from(decks)
    .leftJoin(cards, and(eq(cards.deckId, decks.id), isNull(cards.deletedAt)))
    .where(isNull(decks.deletedAt))
    .groupBy(decks.id)
    .orderBy(desc(decks.createdAt), desc(sql`${decks}.rowid`))
    .all()
    .map(({ deck, cardCount }) => ({ ...deck, cardCount }));
}

export function getDeck(db: AppDatabase, id: string): Deck | undefined {
  return db
    .select()
    .from(decks)
    .where(and(eq(decks.id, id), isNull(decks.deletedAt)))
    .get();
}

export function createDeck(db: AppDatabase, input: DeckInput, now: Date): Deck {
  const values = normalizeDeckInput(input);
  return db
    .insert(decks)
    .values({
      id: newId(),
      name: values.name,
      description: values.description,
      sourceLang: values.sourceLang,
      targetLang: values.targetLang,
      color: values.color ?? null,
      studyDirection: values.studyDirection ?? 'forward',
      newCardsPerDay: getSetting(db, 'newCardsPerDay'),
      createdAt: now,
      updatedAt: now,
    })
    .returning()
    .get();
}

/** Updates a deck; switching on a study direction creates the missing scheduling rows. */
export function updateDeck(
  db: AppDatabase,
  id: string,
  input: DeckInput,
  now: Date,
): Deck | undefined {
  const values = normalizeDeckInput(input);
  return db.transaction((tx) => {
    const deck = tx
      .update(decks)
      .set({
        name: values.name,
        description: values.description,
        sourceLang: values.sourceLang,
        targetLang: values.targetLang,
        color: values.color ?? null,
        ...(values.studyDirection ? { studyDirection: values.studyDirection } : {}),
        updatedAt: now,
      })
      .where(and(eq(decks.id, id), isNull(decks.deletedAt)))
      .returning()
      .get();
    if (deck) ensureProgressRows(tx, id, now);
    return deck;
  });
}

/** Soft-deletes a deck and all its live cards (kept for undo/sync, hidden everywhere). */
export function deleteDeck(db: AppDatabase, id: string, now: Date): void {
  db.transaction((tx) => {
    tx.update(cards)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(cards.deckId, id), isNull(cards.deletedAt)))
      .run();
    tx.update(decks)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(decks.id, id), isNull(decks.deletedAt)))
      .run();
  });
}

/** Sets the daily new-words limit of every deck (the Settings value applies to all decks). */
export function setNewCardsPerDayForAllDecks(db: AppDatabase, limit: number, now: Date): void {
  db.update(decks).set({ newCardsPerDay: limit, updatedAt: now }).run();
}
