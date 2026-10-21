import { eq } from 'drizzle-orm';

import { cardProgress, cards } from '@/db/schema';
import { deleteDeck, listDecks } from '@/features/decks/repository';
import { createTestDb, fixedNow, makeDeck } from '@/test-utils';

import {
  countCards,
  createCard,
  deleteCard,
  findDuplicate,
  getCard,
  listCards,
  listReferencedImages,
  updateCard,
} from '../repository';

const MINUTE = 60_000;
const apple = { term: ' apple ', translation: 'تفاحة', example: 'I eat an apple.', notes: '' };

describe('cards repository', () => {
  it('creates a normalized card', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    const card = createCard(db, deck.id, apple, fixedNow());
    expect(card).toMatchObject({
      deckId: deck.id,
      term: 'apple',
      translation: 'تفاحة',
      example: 'I eat an apple.',
      notes: null,
      createdAt: fixedNow(),
      deletedAt: null,
    });
    expect(getCard(db, card.id)).toEqual(card);
  });

  it('creates a forward progress row that is new and due now', () => {
    const db = createTestDb();
    const card = createCard(db, makeDeck(db).id, apple, fixedNow());
    const rows = db.select().from(cardProgress).where(eq(cardProgress.cardId, card.id)).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      direction: 'forward',
      state: 'new',
      repetitions: 0,
      dueAt: fixedNow(),
    });
  });

  it('rolls back the card if its progress row cannot be created', () => {
    const db = createTestDb();
    expect(() => createCard(db, 'missing-deck', apple, fixedNow())).toThrow();
    expect(db.select().from(cards).all()).toEqual([]);
    expect(db.select().from(cardProgress).all()).toEqual([]);
  });

  it('lists live cards of the deck, newest first', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    const other = makeDeck(db);
    createCard(db, deck.id, { term: 'one', translation: '1' }, fixedNow());
    createCard(db, deck.id, { term: 'two', translation: '2' }, fixedNow(MINUTE));
    createCard(db, other.id, { term: 'elsewhere', translation: 'x' }, fixedNow());
    expect(listCards(db, deck.id).map((c) => c.term)).toEqual(['two', 'one']);
  });

  it('keeps creation order for cards created in the same millisecond', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    for (const term of ['a', 'b', 'c', 'd'])
      createCard(db, deck.id, { term, translation: 'x' }, fixedNow());
    expect(listCards(db, deck.id).map((c) => c.term)).toEqual(['d', 'c', 'b', 'a']);
  });

  it('updates a card and bumps updatedAt', () => {
    const db = createTestDb();
    const card = createCard(db, makeDeck(db).id, apple, fixedNow());
    const updated = updateCard(
      db,
      card.id,
      { term: 'Apple', translation: 'تفاحة حمراء', notes: 'fruit' },
      fixedNow(MINUTE),
    );
    expect(updated).toMatchObject({
      term: 'Apple',
      translation: 'تفاحة حمراء',
      example: null,
      notes: 'fruit',
      updatedAt: fixedNow(MINUTE),
    });
  });

  it('soft-deletes a card: hidden from list/get, deck count updated', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    const card = createCard(db, deck.id, apple, fixedNow());
    createCard(db, deck.id, { term: 'pear', translation: 'إجاصة' }, fixedNow());

    deleteCard(db, card.id, fixedNow(MINUTE));

    expect(getCard(db, card.id)).toBeUndefined();
    expect(listCards(db, deck.id).map((c) => c.term)).toEqual(['pear']);
    expect(listDecks(db)[0].cardCount).toBe(1);
    expect(updateCard(db, card.id, apple, fixedNow())).toBeUndefined();
  });

  it('lists nothing for a deleted deck', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    createCard(db, deck.id, apple, fixedNow());
    deleteDeck(db, deck.id, fixedNow());
    expect(listCards(db, deck.id)).toEqual([]);
  });

  describe('findDuplicate', () => {
    it('matches the same term ignoring case and extra spaces', () => {
      const db = createTestDb();
      const deck = makeDeck(db);
      const card = createCard(db, deck.id, { term: 'Ice cream', translation: 'x' }, fixedNow());
      expect(findDuplicate(db, deck.id, '  ice   CREAM ')?.id).toBe(card.id);
    });

    it('ignores other decks, deleted cards, the card being edited and blank input', () => {
      const db = createTestDb();
      const deck = makeDeck(db);
      const other = makeDeck(db);
      createCard(db, other.id, { term: 'apple', translation: 'x' }, fixedNow());
      const deleted = createCard(db, deck.id, { term: 'pear', translation: 'x' }, fixedNow());
      deleteCard(db, deleted.id, fixedNow());
      const self = createCard(db, deck.id, { term: 'plum', translation: 'x' }, fixedNow());

      expect(findDuplicate(db, deck.id, 'apple')).toBeUndefined();
      expect(findDuplicate(db, deck.id, 'pear')).toBeUndefined();
      expect(findDuplicate(db, deck.id, 'plum', self.id)).toBeUndefined();
      expect(findDuplicate(db, deck.id, '   ')).toBeUndefined();
    });
  });

  it('countCards counts live cards of a deck or of all live decks', () => {
    const db = createTestDb();
    const a = makeDeck(db);
    const b = makeDeck(db);
    createCard(db, a.id, apple, fixedNow());
    const gone = createCard(db, a.id, apple, fixedNow());
    createCard(db, b.id, apple, fixedNow());
    deleteCard(db, gone.id, fixedNow());
    expect(countCards(db, a.id)).toBe(1);
    expect(countCards(db)).toBe(2);
    deleteDeck(db, b.id, fixedNow());
    expect(countCards(db)).toBe(1);
  });

  it('stores the new optional fields', () => {
    const db = createTestDb();
    const card = createCard(
      db,
      makeDeck(db).id,
      {
        term: 'apple',
        translation: 'pomme',
        transcription: '/ˈæp.əl/',
        example: 'I eat an apple.',
        exampleTranslation: 'Je mange une pomme.',
        imageUri: 'file:///document/card-images/a.jpg',
      },
      fixedNow(),
    );
    expect(getCard(db, card.id)).toMatchObject({
      transcription: '/ˈæp.əl/',
      exampleTranslation: 'Je mange une pomme.',
      imageUri: 'file:///document/card-images/a.jpg',
    });
  });

  it('lists pictures of every card, deleted ones included (they can be restored)', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    createCard(db, deck.id, { ...apple, imageUri: 'file:///a.jpg' }, fixedNow());
    const gone = createCard(db, deck.id, { ...apple, imageUri: 'file:///b.jpg' }, fixedNow());
    createCard(db, deck.id, apple, fixedNow());
    deleteCard(db, gone.id, fixedNow());
    expect(listReferencedImages(db).sort()).toEqual(['file:///a.jpg', 'file:///b.jpg']);
  });
});
