import { randomUUID } from 'crypto';

import {
  cardProgress,
  cards,
  decks,
  reviewLogs,
  tags,
  type Card,
  type CardProgress,
  type Deck,
  type NewCard,
  type NewCardProgress,
  type NewDeck,
  type NewReviewLog,
  type NewTag,
  type ReviewLog,
  type Tag,
} from '@/db/schema';
import type { AppDatabase } from '@/db/types';

import { fixedNow } from './time';

/** Test data factories: insert a row with sensible defaults, override any field, return the row. */

export function makeDeck(db: AppDatabase, overrides: Partial<NewDeck> = {}): Deck {
  return db
    .insert(decks)
    .values({
      id: randomUUID(),
      name: 'Test deck',
      sourceLang: 'en',
      targetLang: 'ar',
      createdAt: fixedNow(),
      updatedAt: fixedNow(),
      ...overrides,
    })
    .returning()
    .get();
}

export function makeCard(db: AppDatabase, overrides: Partial<NewCard> & { deckId: string }): Card {
  return db
    .insert(cards)
    .values({
      id: randomUUID(),
      term: 'apple',
      translation: 'تفاحة',
      createdAt: fixedNow(),
      updatedAt: fixedNow(),
      ...overrides,
    })
    .returning()
    .get();
}

export function makeProgress(
  db: AppDatabase,
  overrides: Partial<NewCardProgress> & { cardId: string },
): CardProgress {
  return db
    .insert(cardProgress)
    .values({
      id: randomUUID(),
      direction: 'forward',
      dueAt: fixedNow(),
      createdAt: fixedNow(),
      updatedAt: fixedNow(),
      ...overrides,
    })
    .returning()
    .get();
}

export function makeReviewLog(
  db: AppDatabase,
  overrides: Partial<NewReviewLog> & { cardId: string },
): ReviewLog {
  return db
    .insert(reviewLogs)
    .values({
      id: randomUUID(),
      direction: 'forward',
      mode: 'flashcard',
      rating: 'good',
      reviewedAt: fixedNow(),
      prevIntervalDays: 0,
      newIntervalDays: 1,
      ...overrides,
    })
    .returning()
    .get();
}

export function makeTag(db: AppDatabase, overrides: Partial<NewTag> = {}): Tag {
  return db
    .insert(tags)
    .values({
      id: randomUUID(),
      name: `tag-${randomUUID().slice(0, 8)}`,
      createdAt: fixedNow(),
      updatedAt: fixedNow(),
      ...overrides,
    })
    .returning()
    .get();
}
