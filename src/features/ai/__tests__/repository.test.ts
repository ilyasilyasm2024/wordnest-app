import { createCard, deleteCard } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { getKnownTerms } from '../repository';

describe('getKnownTerms', () => {
  it('lists live words of a deck, or of every deck in that language, newest first', () => {
    const db = createTestDb();
    const en = createDeck(db, { name: 'House', sourceLang: 'en', targetLang: 'ar' }, fixedNow());
    const en2 = createDeck(db, { name: 'Food', sourceLang: 'en', targetLang: 'fr' }, fixedNow());
    const fr = createDeck(db, { name: 'Maison', sourceLang: 'fr', targetLang: 'ar' }, fixedNow());
    createCard(db, en.id, { term: 'door', translation: 'باب' }, fixedNow(1));
    const window = createCard(db, en.id, { term: 'window', translation: 'نافذة' }, fixedNow(2));
    createCard(db, en2.id, { term: 'bread', translation: 'pain' }, fixedNow(3));
    createCard(db, fr.id, { term: 'porte', translation: 'باب' }, fixedNow(4));
    deleteCard(db, window.id, fixedNow(5));

    expect(getKnownTerms(db, { deckId: en.id })).toEqual(['door']);
    expect(getKnownTerms(db, { sourceLang: 'en' })).toEqual(['bread', 'door']);
    expect(getKnownTerms(db, { sourceLang: 'en' }, 1)).toEqual(['bread']);
  });
});
