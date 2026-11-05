import { isNull } from 'drizzle-orm';

import { decks, type Deck } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { importIntoNewDeck } from '@/features/import-export/repository';

import {
  allStarterTitles,
  starterItems,
  starterTitle,
  uniqueDeckName,
  type StarterDeck,
  type StarterLanguage,
} from './decks';

/**
 * Adds a starter deck learnt in `source` with translations in `target` (named in the UI language).
 * Adding it again creates "Name (2)".
 */
export function addStarterDeck(
  db: AppDatabase,
  starter: StarterDeck,
  source: StarterLanguage,
  target: StarterLanguage,
  uiLanguage: string,
  now: Date,
): { deck: Deck; imported: number } {
  const taken = db
    .select({ name: decks.name })
    .from(decks)
    .where(isNull(decks.deletedAt))
    .all()
    .map((row) => row.name);
  const name = uniqueDeckName(starterTitle(starter, source, uiLanguage), taken);
  const result = importIntoNewDeck(
    db,
    { name, sourceLang: source, targetLang: target, color: '0' },
    starterItems(starter, source, target),
    // Two words can share a spelling in the learnt language (they get a note): keep both.
    'keep',
    now,
  );
  return { deck: result.deck, imported: result.imported };
}

/**
 * Starter decks already added in the learnt language `source` (a live deck carries the starter's
 * name, in any UI language).
 */
export function addedStarterIds(
  db: AppDatabase,
  starters: readonly StarterDeck[],
  source: StarterLanguage,
): Set<string> {
  const names = new Set(
    db
      .select({ name: decks.name })
      .from(decks)
      .where(isNull(decks.deletedAt))
      .all()
      .map((row) => row.name),
  );
  return new Set(
    starters
      .filter((starter) => allStarterTitles(starter, source).some((title) => names.has(title)))
      .map((starter) => starter.id),
  );
}
