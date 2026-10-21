import { and, desc, eq, isNull, sql } from 'drizzle-orm';

import { cards, decks } from '@/db/schema';
import type { AppDatabase } from '@/db/types';

import { MAX_EXCLUDE } from '../../../supabase/functions/ai-assist/logic';

/**
 * Words the user already has, newest first, so the AI can avoid repeating them: the words of one
 * deck, or of every deck in that learning language.
 */
export function getKnownTerms(
  db: AppDatabase,
  scope: { deckId: string } | { sourceLang: string },
  limit = MAX_EXCLUDE,
): string[] {
  return db
    .select({ term: cards.term })
    .from(cards)
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(
      and(
        isNull(cards.deletedAt),
        isNull(decks.deletedAt),
        'deckId' in scope ? eq(cards.deckId, scope.deckId) : eq(decks.sourceLang, scope.sourceLang),
      ),
    )
    .orderBy(desc(cards.createdAt), desc(sql`${cards}.rowid`))
    .limit(limit)
    .all()
    .map((row) => row.term);
}
