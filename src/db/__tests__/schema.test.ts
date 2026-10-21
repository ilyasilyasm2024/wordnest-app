import { eq } from 'drizzle-orm';

import {
  createTestDb,
  fixedNow,
  makeCard,
  makeDeck,
  makeProgress,
  makeReviewLog,
  makeTag,
} from '@/test-utils';

import { cardProgress, cards, cardTags, decks, reviewLogs, settings, tags } from '../schema';

describe('schema', () => {
  it('round-trips a deck with defaults', () => {
    const db = createTestDb();
    const deck = makeDeck(db, { name: 'English – Basics' });
    const stored = db.select().from(decks).where(eq(decks.id, deck.id)).get();
    expect(stored).toMatchObject({
      name: 'English – Basics',
      sourceLang: 'en',
      targetLang: 'ar',
      newCardsPerDay: 20,
      deletedAt: null,
    });
    expect(stored?.createdAt).toEqual(fixedNow());
  });

  it('round-trips a card with Arabic text and optional fields', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    const card = makeCard(db, { deckId: deck.id, example: 'I eat an apple.' });
    expect(db.select().from(cards).where(eq(cards.id, card.id)).get()).toMatchObject({
      term: 'apple',
      translation: 'تفاحة',
      example: 'I eat an apple.',
      notes: null,
    });
  });

  it('gives new progress rows SM-2 defaults', () => {
    const db = createTestDb();
    const card = makeCard(db, { deckId: makeDeck(db).id });
    const progress = makeProgress(db, { cardId: card.id });
    expect(progress).toMatchObject({
      state: 'new',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
    });
  });

  it('round-trips review logs, tags and settings', () => {
    const db = createTestDb();
    const card = makeCard(db, { deckId: makeDeck(db).id });
    makeReviewLog(db, { cardId: card.id, rating: 'easy' });
    const tag = makeTag(db, { name: 'verbs' });
    db.insert(cardTags).values({ cardId: card.id, tagId: tag.id }).run();
    db.insert(settings).values({ key: 'k', value: '"v"' }).run();

    expect(db.select().from(reviewLogs).all()).toHaveLength(1);
    expect(db.select().from(tags).get()?.name).toBe('verbs');
    expect(db.select().from(cardTags).all()).toEqual([{ cardId: card.id, tagId: tag.id }]);
    expect(db.select().from(settings).get()?.value).toBe('"v"');
  });

  it('rejects a card whose deck does not exist (foreign keys on)', () => {
    const db = createTestDb();
    expect(() => makeCard(db, { deckId: 'missing-deck' })).toThrow(/FOREIGN KEY/);
  });

  it('allows only one progress row per card and direction', () => {
    const db = createTestDb();
    const card = makeCard(db, { deckId: makeDeck(db).id });
    makeProgress(db, { cardId: card.id, direction: 'forward' });
    makeProgress(db, { cardId: card.id, direction: 'reverse' });
    expect(() => makeProgress(db, { cardId: card.id, direction: 'forward' })).toThrow(/UNIQUE/);
  });

  it('rejects duplicate tag names', () => {
    const db = createTestDb();
    makeTag(db, { name: 'food' });
    expect(() => makeTag(db, { name: 'food' })).toThrow(/UNIQUE/);
  });

  it('cascades a hard delete of a deck to its cards, progress and logs', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    const card = makeCard(db, { deckId: deck.id });
    makeProgress(db, { cardId: card.id });
    makeReviewLog(db, { cardId: card.id });

    db.delete(decks).where(eq(decks.id, deck.id)).run();

    expect(db.select().from(cards).all()).toEqual([]);
    expect(db.select().from(cardProgress).all()).toEqual([]);
    expect(db.select().from(reviewLogs).all()).toEqual([]);
  });
});
