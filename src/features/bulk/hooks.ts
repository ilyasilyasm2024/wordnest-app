import { useMemo } from 'react';

import { notifyChanged, useDb } from '@/db';
import { now } from '@/lib/time';

import { addTagToCards, deleteCards, moveCards, resetProgress, restoreCards } from './repository';

const ALL = ['cards', 'card_progress', 'card_tags', 'tags', 'decks'] as const;

export function useBulkActions() {
  const db = useDb();
  return useMemo(
    () => ({
      move(ids: readonly string[], deckId: string) {
        const count = moveCards(db, ids, deckId, now());
        notifyChanged(...ALL);
        return count;
      },
      remove(ids: readonly string[]) {
        const count = deleteCards(db, ids, now());
        notifyChanged(...ALL);
        return count;
      },
      restore(ids: readonly string[]) {
        restoreCards(db, ids, now());
        notifyChanged(...ALL);
      },
      reset(ids: readonly string[]) {
        resetProgress(db, ids, now());
        notifyChanged(...ALL);
      },
      tag(ids: readonly string[], name: string) {
        addTagToCards(db, ids, name, now());
        notifyChanged(...ALL);
      },
    }),
    [db],
  );
}
