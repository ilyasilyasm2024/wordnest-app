import { useCallback, useEffect, useMemo } from 'react';

import { notifyChanged, useDb, useDbQuery, type AppDatabase } from '@/db';
import { setCardTags } from '@/features/tags/repository';
import { now } from '@/lib/time';

import { cleanupOrphanImages, deleteCardImage } from './images';

import {
  countCards,
  createCard,
  deleteCard,
  findDuplicate,
  getCard,
  listCards,
  listCardsInScope,
  listReferencedImages,
  setFavorite,
  updateCard,
} from './repository';
import type { CardInput } from './validation';

export function useCards(deckId: string) {
  const query = useCallback((db: AppDatabase) => listCards(db, deckId), [deckId]);
  return useDbQuery(['cards', 'decks'], query);
}

/** Live cards of one deck, or of every deck when `deckId` is undefined. */
export function useCardCount(deckId?: string) {
  const query = useCallback((db: AppDatabase) => countCards(db, deckId), [deckId]);
  return useDbQuery(['cards', 'decks'], query);
}

/** Live cards of one deck, or of every deck — e.g. the pool for multiple-choice distractors. */
export function useScopeCards(deckId?: string) {
  const query = useCallback((db: AppDatabase) => listCardsInScope(db, deckId), [deckId]);
  return useDbQuery(['cards', 'decks'], query);
}

export function useCard(id: string | undefined) {
  const query = useCallback((db: AppDatabase) => (id ? getCard(db, id) : undefined), [id]);
  return useDbQuery(['cards'], query);
}

/** Card mutations; each one notifies live queries. */
export function useCardActions() {
  const db = useDb();
  return useMemo(
    () => ({
      /** Creates a card; `tags` (names) are created if needed and linked. */
      create(deckId: string, input: CardInput, tags?: readonly string[]) {
        const at = now();
        const card = db.transaction((tx) => {
          const created = createCard(tx, deckId, input, at);
          if (tags) setCardTags(tx, created.id, tags, at);
          return created;
        });
        notifyChanged('cards', 'card_progress', 'tags', 'card_tags');
        return card;
      },
      /** Updates a card; when `tags` is given, the card's tags are replaced by it. */
      update(id: string, input: CardInput, tags?: readonly string[]) {
        const previousImage = getCard(db, id)?.imageUri;
        const at = now();
        const card = db.transaction((tx) => {
          const updated = updateCard(tx, id, input, at);
          if (updated && tags) setCardTags(tx, id, tags, at);
          return updated;
        });
        // A replaced or removed picture is no longer referenced: delete the file.
        if (card && previousImage && previousImage !== card.imageUri)
          deleteCardImage(previousImage);
        notifyChanged('cards');
        return card;
      },
      toggleFavorite(id: string) {
        const card = getCard(db, id);
        if (!card) return;
        setFavorite(db, id, !card.isFavorite, now());
        notifyChanged('cards');
      },
      remove(id: string) {
        deleteCard(db, id, now());
        notifyChanged('cards', 'card_progress');
      },
      findDuplicate(deckId: string, term: string, excludeCardId?: string) {
        return findDuplicate(db, deckId, term, excludeCardId);
      },
    }),
    [db],
  );
}

/** Once per app start: delete stored pictures that no card references. */
export function useImageCleanup() {
  const db = useDb();
  useEffect(() => {
    try {
      cleanupOrphanImages(listReferencedImages(db));
    } catch {
      // Best effort: a cleanup failure must never block the app.
    }
  }, [db]);
}
