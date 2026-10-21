import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm';

import { cardProgress, cards, cardTags } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { ensureProgressRows } from '@/features/cards/repository';
import { getOrCreateTag } from '@/features/tags/repository';

/**
 * Moves live cards to another deck, keeping their progress, history and tags. Missing scheduling
 * rows are created if the target deck studies more directions.
 */
export function moveCards(
  db: AppDatabase,
  cardIds: readonly string[],
  targetDeckId: string,
  now: Date,
) {
  if (cardIds.length === 0) return 0;
  return db.transaction((tx) => {
    const moved = tx
      .update(cards)
      .set({ deckId: targetDeckId, updatedAt: now })
      .where(and(inArray(cards.id, [...cardIds]), isNull(cards.deletedAt)))
      .returning({ id: cards.id })
      .all().length;
    ensureProgressRows(tx, targetDeckId, now);
    return moved;
  });
}

/** Soft-deletes cards (restorable with `restoreCards`). */
export function deleteCards(db: AppDatabase, cardIds: readonly string[], now: Date) {
  if (cardIds.length === 0) return 0;
  return db
    .update(cards)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(inArray(cards.id, [...cardIds]), isNull(cards.deletedAt)))
    .returning({ id: cards.id })
    .all().length;
}

/** Undo for `deleteCards`. */
export function restoreCards(db: AppDatabase, cardIds: readonly string[], now: Date) {
  if (cardIds.length === 0) return 0;
  return db
    .update(cards)
    .set({ deletedAt: null, updatedAt: now })
    .where(and(inArray(cards.id, [...cardIds]), isNotNull(cards.deletedAt)))
    .returning({ id: cards.id })
    .all().length;
}

/**
 * Makes cards new again (every direction): state new, default ease, no interval, due now.
 * Review history is kept (statistics, difficulty badges).
 */
export function resetProgress(db: AppDatabase, cardIds: readonly string[], now: Date) {
  if (cardIds.length === 0) return;
  db.update(cardProgress)
    .set({
      state: 'new',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      dueAt: now,
      lastReviewedAt: null,
      updatedAt: now,
    })
    .where(inArray(cardProgress.cardId, [...cardIds]))
    .run();
}

/** Adds a tag (created if needed) to every card; existing links are kept. */
export function addTagToCards(
  db: AppDatabase,
  cardIds: readonly string[],
  tagName: string,
  now: Date,
) {
  if (cardIds.length === 0) return;
  db.transaction((tx) => {
    const tag = getOrCreateTag(tx, tagName, now);
    const already = new Set(
      tx
        .select({ cardId: cardTags.cardId })
        .from(cardTags)
        .where(and(eq(cardTags.tagId, tag.id), inArray(cardTags.cardId, [...cardIds])))
        .all()
        .map((row) => row.cardId),
    );
    const missing = cardIds.filter((id) => !already.has(id));
    if (missing.length > 0) {
      tx.insert(cardTags)
        .values(missing.map((cardId) => ({ cardId, tagId: tag.id })))
        .run();
    }
  });
}
