import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm';

import { cardProgress, cards, cardTags, decks } from '@/db/schema';
import type { AppDatabase } from '@/db/types';

import type { SearchableCard } from './query';

export type SearchResult = SearchableCard & { deckName: string; deckSourceLang: string };

/**
 * Live cards (of one deck, or all decks) with their scheduling rows for the deck's enabled
 * directions and their tag ids — ready for `filterCards`.
 */
export function loadSearchableCards(db: AppDatabase, deckId?: string): SearchResult[] {
  const rows = db
    .select({
      card: cards,
      order: sql<number>`${cards}.rowid`,
      deckName: decks.name,
      deckSourceLang: decks.sourceLang,
    })
    .from(cards)
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(
      and(
        isNull(cards.deletedAt),
        isNull(decks.deletedAt),
        deckId ? eq(cards.deckId, deckId) : undefined,
      ),
    )
    .all();
  if (rows.length === 0) return [];

  const progress = db
    .select({
      cardId: cardProgress.cardId,
      state: cardProgress.state,
      intervalDays: cardProgress.intervalDays,
      easeFactor: cardProgress.easeFactor,
      dueAt: cardProgress.dueAt,
    })
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(
      and(
        isNull(cards.deletedAt),
        deckId ? eq(cards.deckId, deckId) : undefined,
        or(
          and(
            eq(cardProgress.direction, 'forward'),
            inArray(decks.studyDirection, ['forward', 'both']),
          ),
          and(
            eq(cardProgress.direction, 'reverse'),
            inArray(decks.studyDirection, ['reverse', 'both']),
          ),
        ),
      ),
    )
    .all();
  const tagLinks = db
    .select({ cardId: cardTags.cardId, tagId: cardTags.tagId })
    .from(cardTags)
    .innerJoin(cards, eq(cards.id, cardTags.cardId))
    .where(and(isNull(cards.deletedAt), deckId ? eq(cards.deckId, deckId) : undefined))
    .all();

  const progressByCard = new Map<string, SearchableCard['progress']>();
  for (const { cardId, ...row } of progress) {
    progressByCard.set(cardId, [...(progressByCard.get(cardId) ?? []), row]);
  }
  const tagsByCard = new Map<string, string[]>();
  for (const { cardId, tagId } of tagLinks)
    tagsByCard.set(cardId, [...(tagsByCard.get(cardId) ?? []), tagId]);

  return rows.map(({ card, order, deckName, deckSourceLang }) => ({
    ...card,
    order,
    deckName,
    deckSourceLang,
    progress: progressByCard.get(card.id) ?? [],
    tagIds: tagsByCard.get(card.id) ?? [],
  }));
}
