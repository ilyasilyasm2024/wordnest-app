import { isNull } from 'drizzle-orm';

import { decks, type Deck } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { importIntoNewDeck } from '@/features/import-export/repository';

import {
  localized,
  starterItems,
  uniqueDeckName,
  type StarterDeck,
  type StarterTarget,
} from './decks';

/** Adds a starter deck (named in the UI language). Adding it again creates "Name (2)". */
export function addStarterDeck(
  db: AppDatabase,
  starter: StarterDeck,
  target: StarterTarget,
  uiLanguage: string,
  now: Date,
): { deck: Deck; imported: number } {
  const taken = db
    .select({ name: decks.name })
    .from(decks)
    .where(isNull(decks.deletedAt))
    .all()
    .map((row) => row.name);
  const name = uniqueDeckName(localized(starter.title, uiLanguage), taken);
  const result = importIntoNewDeck(
    db,
    { name, sourceLang: starter.sourceLang, targetLang: target, color: '0' },
    starterItems(starter, target),
    'skip',
    now,
  );
  return { deck: result.deck, imported: result.imported };
}

/** Starter decks already added (a live deck carries the starter's name in any UI language). */
export function addedStarterIds(db: AppDatabase, starters: readonly StarterDeck[]): Set<string> {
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
      .filter((starter) => Object.values(starter.title).some((title) => names.has(title)))
      .map((starter) => starter.id),
  );
}
