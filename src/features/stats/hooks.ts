import { useCallback } from 'react';

import { useDbQuery, type AppDatabase } from '@/db';

import { getStatsData, listStatsDecks } from './repository';

const STATS_TABLES = ['cards', 'card_progress', 'decks', 'review_logs'] as const;

export function useStatsData(deckId: string | undefined) {
  const query = useCallback((db: AppDatabase) => getStatsData(db, deckId), [deckId]);
  return useDbQuery(STATS_TABLES, query);
}

export function useStatsDecks() {
  return useDbQuery(['cards', 'decks'], listStatsDecks);
}
