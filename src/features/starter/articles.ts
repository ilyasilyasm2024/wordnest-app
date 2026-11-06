import { and, eq, isNull } from 'drizzle-orm';

import { cards } from '@/db/schema';
import type { AppDatabase } from '@/db/types';

import { existingStarterDecks } from './attachImages';
import { wordIn } from './decks';

/** A word without its article or gender mark: "la pomme" → "pomme", "die Leute (Pl.)" → "leute". */
export function withoutArticle(word: string): string {
  return word
    .trim()
    .replace(/\s*\((m|f|pl\.?)\)$/i, '')
    .replace(/^(le|la|les|der|die|das)\s+/i, '')
    .replace(/^l['’]\s*/i, '')
    .toLocaleLowerCase();
}

const pair = (term: string, translation: string) =>
  `${withoutArticle(term)}\u0000${withoutArticle(translation)}`;

/**
 * Starter decks added before the words had their articles ("pomme" instead of "la pomme"): their
 * cards get the current spelling. Only cards that differ by the article alone are changed, so a
 * word the user edited stays as it is. Returns how many cards changed.
 */
export function refreshStarterArticles(db: AppDatabase, now: Date): number {
  let changed = 0;
  for (const { deckId, starter, source, target } of existingStarterDecks(db)) {
    const current = new Map<string, { term: string; translation: string }>();
    for (const card of starter.cards) {
      const term = wordIn(card, source);
      const translation = wordIn(card, target);
      current.set(pair(term, translation), { term, translation });
    }
    const rows = db
      .select({ id: cards.id, term: cards.term, translation: cards.translation })
      .from(cards)
      .where(and(eq(cards.deckId, deckId), isNull(cards.deletedAt)))
      .all();
    for (const row of rows) {
      const next = current.get(pair(row.term, row.translation));
      if (!next || (next.term === row.term && next.translation === row.translation)) continue;
      db.update(cards)
        .set({ term: next.term, translation: next.translation, updatedAt: now })
        .where(eq(cards.id, row.id))
        .run();
      changed += 1;
    }
  }
  return changed;
}
