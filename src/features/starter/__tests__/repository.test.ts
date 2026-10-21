import { listCards } from '@/features/cards/repository';
import { listDecks } from '@/features/decks/repository';
import { getDeckTags } from '@/features/tags/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { STARTER_DECKS } from '../decks';
import { addedStarterIds, addStarterDeck } from '../repository';

const verbs = STARTER_DECKS.find((deck) => deck.id === 'everyday-verbs')!;

describe('addStarterDeck', () => {
  it('creates the deck in the UI language with every word, translation and tag', () => {
    const db = createTestDb();
    const { deck, imported } = addStarterDeck(db, verbs, 'ar', 'fr', fixedNow());
    expect(deck).toMatchObject({ name: verbs.title.fr, sourceLang: 'en', targetLang: 'ar' });
    expect(imported).toBe(verbs.cards.length);
    const cards = listCards(db, deck.id);
    expect(cards.find((card) => card.term === 'eat')?.translation).toBe('يأكل');
    expect(getDeckTags(db, deck.id).map((tag) => tag.name)).toEqual(['verbs']);
  });

  it('adding the same starter deck again creates a numbered copy', () => {
    const db = createTestDb();
    addStarterDeck(db, verbs, 'fr', 'en', fixedNow());
    const second = addStarterDeck(db, verbs, 'fr', 'en', fixedNow());
    expect(second.deck.name).toBe(`${verbs.title.en} (2)`);
    expect(listDecks(db)).toHaveLength(2);
  });

  it('knows which starter decks are already added (in any UI language)', () => {
    const db = createTestDb();
    expect(addedStarterIds(db, STARTER_DECKS).size).toBe(0);
    addStarterDeck(db, verbs, 'fr', 'ar', fixedNow());
    expect([...addedStarterIds(db, STARTER_DECKS)]).toEqual(['everyday-verbs']);
  });
});
