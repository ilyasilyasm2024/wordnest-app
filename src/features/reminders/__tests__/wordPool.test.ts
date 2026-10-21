import { createCard, deleteCard, setFavorite } from '@/features/cards/repository';
import { createDeck, deleteDeck } from '@/features/decks/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { getWordPool } from '../repository';

function setup() {
  const db = createTestDb();
  const house = createDeck(db, { name: 'House', sourceLang: 'en', targetLang: 'fr' }, fixedNow());
  const food = createDeck(db, { name: 'Food', sourceLang: 'en', targetLang: 'fr' }, fixedNow());
  const door = createCard(db, house.id, { term: 'door', translation: 'porte' }, fixedNow());
  createCard(db, house.id, { term: 'roof', translation: 'toit' }, fixedNow());
  const bread = createCard(db, food.id, { term: 'bread', translation: 'pain' }, fixedNow());
  return { db, house, food, door, bread };
}
const terms = (list: { term: string }[]) => list.map((w) => w.term).sort();

describe('getWordPool', () => {
  it('words of the chosen decks', () => {
    const { db, house } = setup();
    expect(terms(getWordPool(db, { deckIds: [house.id], favorites: false }))).toEqual([
      'door',
      'roof',
    ]);
  });

  it('favorites from any deck, and the union with decks', () => {
    const { db, house, bread } = setup();
    setFavorite(db, bread.id, true, fixedNow());
    expect(terms(getWordPool(db, { deckIds: [], favorites: true }))).toEqual(['bread']);
    expect(terms(getWordPool(db, { deckIds: [house.id], favorites: true }))).toEqual([
      'bread',
      'door',
      'roof',
    ]);
  });

  it('no source → no words; deleted words and decks are left out', () => {
    const { db, house, food, door } = setup();
    expect(getWordPool(db, { deckIds: [], favorites: false })).toEqual([]);
    deleteCard(db, door.id, fixedNow());
    deleteDeck(db, food.id, fixedNow());
    expect(terms(getWordPool(db, { deckIds: [house.id, food.id], favorites: false }))).toEqual([
      'roof',
    ]);
  });
});
