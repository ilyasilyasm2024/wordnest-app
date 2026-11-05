import { listCards } from '@/features/cards/repository';
import { listDecks } from '@/features/decks/repository';
import { getDeckTags } from '@/features/tags/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { STARTER_DECKS, starterTitle } from '../decks';
import { addedStarterIds, addStarterDeck } from '../repository';

const verbs = STARTER_DECKS.find((deck) => deck.id === 'en-a1-actions')!;
const freetime = STARTER_DECKS.find((deck) => deck.id === 'en-a1-freetime')!;

describe('addStarterDeck', () => {
  it('creates the deck in the UI language with every word, translation and tag', () => {
    const db = createTestDb();
    const { deck, imported } = addStarterDeck(db, verbs, 'en', 'ar', 'fr', fixedNow());
    expect(deck).toMatchObject({
      name: starterTitle(verbs, 'en', 'fr'),
      sourceLang: 'en',
      targetLang: 'ar',
    });
    expect(imported).toBe(verbs.cards.length);
    const cards = listCards(db, deck.id);
    expect(cards.find((card) => card.term === 'go')?.translation).toBe('يذهب');
    expect(getDeckTags(db, deck.id).map((tag) => tag.name)).toEqual(['actions']);
  });

  it('learns another language: Arabic words with German translations', () => {
    const db = createTestDb();
    const { deck } = addStarterDeck(db, verbs, 'ar', 'de', 'ar', fixedNow());
    expect(deck).toMatchObject({
      name: 'العربية · أفعال يومية',
      sourceLang: 'ar',
      targetLang: 'de',
    });
    expect(listCards(db, deck.id).find((card) => card.term === 'يذهب')?.translation).toBe('gehen');
  });

  it('keeps both words that share a spelling in the language learnt', () => {
    const db = createTestDb();
    const { deck, imported } = addStarterDeck(db, freetime, 'de', 'en', 'en', fixedNow());
    expect(imported).toBe(freetime.cards.length);
    const films = listCards(db, deck.id).filter((card) => card.term === 'der Film');
    expect(films.map((card) => card.notes).sort()).toEqual(['film', 'movie']);
  });

  it('adding the same starter deck again creates a numbered copy', () => {
    const db = createTestDb();
    addStarterDeck(db, verbs, 'en', 'fr', 'en', fixedNow());
    const second = addStarterDeck(db, verbs, 'en', 'fr', 'en', fixedNow());
    expect(second.deck.name).toBe(`${starterTitle(verbs, 'en', 'en')} (2)`);
    expect(listDecks(db)).toHaveLength(2);
  });

  it('knows which starter decks are already added, per language learnt (in any UI language)', () => {
    const db = createTestDb();
    expect(addedStarterIds(db, STARTER_DECKS, 'en').size).toBe(0);
    addStarterDeck(db, verbs, 'en', 'fr', 'ar', fixedNow());
    expect([...addedStarterIds(db, STARTER_DECKS, 'en')]).toEqual(['en-a1-actions']);
    expect(addedStarterIds(db, STARTER_DECKS, 'de').size).toBe(0);
  });
});
