import { useCallback, useMemo } from 'react';

import { notifyChanged, useDb, useDbQuery, type AppDatabase } from '@/db';
import { now } from '@/lib/time';

import {
  deleteTag,
  getCardTags,
  getDeckTags,
  getTagsByCard,
  listTags,
  renameTag,
  setTagColor,
} from './repository';

const TAG_TABLES = ['tags', 'card_tags', 'cards', 'decks'] as const;

export function useTags() {
  return useDbQuery(TAG_TABLES, listTags);
}

export function useCardTags(cardId: string | undefined) {
  const query = useCallback((db: AppDatabase) => (cardId ? getCardTags(db, cardId) : []), [cardId]);
  return useDbQuery(TAG_TABLES, query);
}

export function useTagsByCard(deckId?: string) {
  const query = useCallback((db: AppDatabase) => getTagsByCard(db, deckId), [deckId]);
  return useDbQuery(TAG_TABLES, query);
}

export function useDeckTags(deckId: string) {
  const query = useCallback((db: AppDatabase) => getDeckTags(db, deckId), [deckId]);
  return useDbQuery(TAG_TABLES, query);
}

export function useTagActions() {
  const db = useDb();
  return useMemo(
    () => ({
      rename(id: string, name: string) {
        const result = renameTag(db, id, name, now());
        notifyChanged('tags');
        return result;
      },
      setColor(id: string, color: string | null) {
        setTagColor(db, id, color, now());
        notifyChanged('tags');
      },
      remove(id: string) {
        deleteTag(db, id);
        notifyChanged('tags', 'card_tags');
      },
    }),
    [db],
  );
}
