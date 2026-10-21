import { and, asc, eq, isNull, sql } from 'drizzle-orm';

import { cards, type Deck } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { createCard, findDuplicate } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import type { DeckInput } from '@/features/decks/validation';
import { getTagsByCard, setCardTags } from '@/features/tags/repository';
import { normalizeForCompare } from '@/lib/text';

import type { ExportCard, ImportItem } from './csv';

export type DuplicateMode = 'skip' | 'keep';
export type ImportSummary = { imported: number; skipped: number };

/** Items whose term already exists in the deck, or appears earlier in the same file. */
export function countDuplicates(
  db: AppDatabase,
  deckId: string | undefined,
  items: readonly ImportItem[],
) {
  const seen = new Set<string>();
  let duplicates = 0;
  for (const { input } of items) {
    const key = normalizeForCompare(input.term);
    if (seen.has(key) || (deckId && findDuplicate(db, deckId, input.term))) duplicates += 1;
    seen.add(key);
  }
  return duplicates;
}

function importInto(
  db: AppDatabase,
  deckId: string,
  items: readonly ImportItem[],
  duplicates: DuplicateMode,
  now: Date,
): ImportSummary {
  const seen = new Set<string>();
  let imported = 0;
  let skipped = 0;
  for (const { input, tags } of items) {
    const key = normalizeForCompare(input.term);
    if (duplicates === 'skip' && (seen.has(key) || findDuplicate(db, deckId, input.term))) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    const card = createCard(db, deckId, input, now);
    if (tags.length > 0) setCardTags(db, card.id, tags, now);
    imported += 1;
  }
  return { imported, skipped };
}

/** Imports into an existing deck, all or nothing. */
export function importCards(
  db: AppDatabase,
  deckId: string,
  items: readonly ImportItem[],
  duplicates: DuplicateMode,
  now: Date,
): ImportSummary {
  return db.transaction((tx) => importInto(tx, deckId, items, duplicates, now));
}

/** Creates a deck and imports into it, all or nothing. */
export function importIntoNewDeck(
  db: AppDatabase,
  deck: DeckInput,
  items: readonly ImportItem[],
  duplicates: DuplicateMode,
  now: Date,
): ImportSummary & { deck: Deck } {
  return db.transaction((tx) => {
    const created = createDeck(tx, deck, now);
    return { deck: created, ...importInto(tx, created.id, items, duplicates, now) };
  });
}

/** A deck's live cards, oldest first, in export shape. */
export function getExportCards(db: AppDatabase, deckId: string): ExportCard[] {
  return getExportCardsWithImages(db, deckId).map(({ imageUri: _image, ...card }) => card);
}

/** Like getExportCards, plus each word's local picture (for the PDF). */
export function getExportCardsWithImages(
  db: AppDatabase,
  deckId: string,
): (ExportCard & { imageUri: string | null })[] {
  const tagsByCard = getTagsByCard(db, deckId);
  return db
    .select()
    .from(cards)
    .where(and(eq(cards.deckId, deckId), isNull(cards.deletedAt)))
    .orderBy(asc(cards.createdAt), asc(sql`${cards}.rowid`))
    .all()
    .map((card) => ({
      term: card.term,
      translation: card.translation,
      transcription: card.transcription,
      example: card.example,
      exampleTranslation: card.exampleTranslation,
      notes: card.notes,
      tags: (tagsByCard.get(card.id) ?? []).map((tag) => tag.name),
      imageUri: card.imageUri,
    }));
}
