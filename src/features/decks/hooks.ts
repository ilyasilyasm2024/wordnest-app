import { useCallback, useMemo } from 'react';

import { notifyChanged, useDb, useDbQuery, type AppDatabase } from '@/db';
import { now } from '@/lib/time';

import { createDeck, deleteDeck, getDeck, listDecks, updateDeck } from './repository';
import type { DeckInput } from './validation';

export function useDecks() {
  return useDbQuery(['decks', 'cards'], listDecks);
}

export function useDeck(id: string | undefined) {
  const query = useCallback((db: AppDatabase) => (id ? getDeck(db, id) : undefined), [id]);
  return useDbQuery(['decks'], query);
}

/** Deck mutations; each one notifies live queries. */
export function useDeckActions() {
  const db = useDb();
  return useMemo(
    () => ({
      create(input: DeckInput) {
        const deck = createDeck(db, input, now());
        notifyChanged('decks');
        return deck;
      },
      update(id: string, input: DeckInput) {
        const deck = updateDeck(db, id, input, now());
        notifyChanged('decks', 'card_progress');
        return deck;
      },
      remove(id: string) {
        deleteDeck(db, id, now());
        notifyChanged('decks', 'cards');
      },
    }),
    [db],
  );
}
