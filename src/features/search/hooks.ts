import { useCallback, useEffect, useMemo, useState } from 'react';

import { useDbQuery, type AppDatabase } from '@/db';

import { filterCards, type CardFilters } from './query';
import { loadSearchableCards, type SearchResult } from './repository';

const SEARCH_TABLES = ['cards', 'decks', 'card_progress', 'card_tags', 'tags'] as const;

/** Cards of a deck (or all decks) filtered and sorted; recomputed when data or filters change. */
export function useFilteredCards(deckId: string | undefined, filters: CardFilters): SearchResult[] {
  const query = useCallback((db: AppDatabase) => loadSearchableCards(db, deckId), [deckId]);
  const all = useDbQuery(SEARCH_TABLES, query);
  const { query: text, status, tagId, sort } = filters;
  return useMemo(
    () => filterCards(all, { query: text, status, tagId, sort }) as SearchResult[],
    [all, text, status, tagId, sort],
  );
}

/** `value`, updated only after it stopped changing for `delayMs`. */
export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
