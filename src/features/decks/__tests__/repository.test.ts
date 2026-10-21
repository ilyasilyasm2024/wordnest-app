import { eq } from 'drizzle-orm';

import { cards, decks } from '@/db/schema';
import { createTestDb, fixedNow, makeCard } from '@/test-utils';

import { createDeck, deleteDeck, getDeck, listDecks, updateDeck } from '../repository';

const input = { name: 'English – Basics', sourceLang: 'en', targetLang: 'ar', color: '2' };
const MINUTE = 60_000;

describe('decks repository', () => {
  it('creates a deck with a UUID, timestamps and normalized fields', () => {
    const db = createTestDb();
    const deck = createDeck(db, { ...input, name: '  Basics  ', description: ' ' }, fixedNow());
    expect(deck.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(deck).toMatchObject({
      name: 'Basics',
      description: null,
      color: '2',
      createdAt: fixedNow(),
      updatedAt: fixedNow(),
      deletedAt: null,
    });
    expect(getDeck(db, deck.id)).toEqual(deck);
  });

  it('lists decks newest first with their live card count', () => {
    const db = createTestDb();
    const older = createDeck(db, { ...input, name: 'Older' }, fixedNow());
    const newer = createDeck(db, { ...input, name: 'Newer' }, fixedNow(MINUTE));
    makeCard(db, { deckId: older.id });
    makeCard(db, { deckId: older.id });
    makeCard(db, { deckId: older.id, deletedAt: fixedNow() });

    expect(listDecks(db).map((d) => [d.name, d.cardCount])).toEqual([
      ['Newer', 0],
      ['Older', 2],
    ]);
    expect(listDecks(db)[0].id).toBe(newer.id);
  });

  it('updates a deck and bumps updatedAt', () => {
    const db = createTestDb();
    const deck = createDeck(db, input, fixedNow());
    const updated = updateDeck(
      db,
      deck.id,
      { ...input, name: 'Renamed', color: '5', targetLang: 'fr' },
      fixedNow(MINUTE),
    );
    expect(updated).toMatchObject({
      name: 'Renamed',
      color: '5',
      targetLang: 'fr',
      createdAt: fixedNow(),
      updatedAt: fixedNow(MINUTE),
    });
  });

  it('soft-deletes a deck: hidden from list/get, row kept with deletedAt', () => {
    const db = createTestDb();
    const deck = createDeck(db, input, fixedNow());
    deleteDeck(db, deck.id, fixedNow(MINUTE));

    expect(listDecks(db)).toEqual([]);
    expect(getDeck(db, deck.id)).toBeUndefined();
    expect(db.select().from(decks).where(eq(decks.id, deck.id)).get()?.deletedAt).toEqual(
      fixedNow(MINUTE),
    );
  });

  it('soft-deletes the deck cards too, but not other decks', () => {
    const db = createTestDb();
    const doomed = createDeck(db, input, fixedNow());
    const kept = createDeck(db, { ...input, name: 'Kept' }, fixedNow());
    makeCard(db, { deckId: doomed.id });
    const keptCard = makeCard(db, { deckId: kept.id });

    deleteDeck(db, doomed.id, fixedNow(MINUTE));

    const all = db.select().from(cards).all();
    expect(all.filter((c) => c.deletedAt === null).map((c) => c.id)).toEqual([keptCard.id]);
    expect(listDecks(db).map((d) => [d.name, d.cardCount])).toEqual([['Kept', 1]]);
  });

  it('does not update or resurrect a deleted deck', () => {
    const db = createTestDb();
    const deck = createDeck(db, input, fixedNow());
    deleteDeck(db, deck.id, fixedNow());
    expect(updateDeck(db, deck.id, { ...input, name: 'Zombie' }, fixedNow())).toBeUndefined();
    expect(getDeck(db, deck.id)).toBeUndefined();
  });
});

describe('decks ordering', () => {
  it('keeps creation order for decks created in the same millisecond', () => {
    const db = createTestDb();
    for (const name of ['a', 'b', 'c']) createDeck(db, { ...input, name }, fixedNow());
    expect(listDecks(db).map((d) => d.name)).toEqual(['c', 'b', 'a']);
  });
});
