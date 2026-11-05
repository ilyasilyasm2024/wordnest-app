import { listCards } from '@/features/cards/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { attachStarterImages } from '../attachImages';
import { STARTER_DECKS } from '../decks';
import { addStarterDeck } from '../repository';

// Bundled assets: "downloading" one gives a local file URI named after the module number.
jest.mock('expo-asset', () => ({
  Asset: {
    fromModule: (module: number) => {
      const asset = {
        uri: `asset://${module}`,
        localUri: null as string | null,
        downloadAsync: async () => {
          asset.localUri = `file:///bundle/asset-${module}.webp`;
          return asset;
        },
      };
      return asset;
    },
  },
}));

const greetings = STARTER_DECKS.find((deck) => deck.id === 'en-a1-greetings')!;
const people = STARTER_DECKS.find((deck) => deck.id === 'en-a1-people')!;

describe('attachStarterImages', () => {
  it('gives every card of the deck its bundled picture, stored with the card pictures', async () => {
    const db = createTestDb();
    const { deck } = addStarterDeck(db, greetings, 'en', 'fr', 'en', fixedNow());
    expect(listCards(db, deck.id).every((card) => card.imageUri === null)).toBe(true);

    await expect(attachStarterImages(db, deck.id, greetings, 'en', 'fr')).resolves.toBe(21);

    const cards = listCards(db, deck.id);
    expect(cards.every((card) => card.imageUri?.startsWith('file:///document/card-images/'))).toBe(
      true,
    );
    expect(cards.every((card) => card.imageUri?.endsWith('.webp'))).toBe(true);
    expect(new Set(cards.map((card) => card.imageUri)).size).toBe(cards.length);
  });

  it('leaves words without a picture as they are, and does nothing the second time', async () => {
    const db = createTestDb();
    const { deck } = addStarterDeck(db, people, 'en', 'ar', 'en', fixedNow());
    const withPicture = people.cards.filter((card) => card.image).length;

    await expect(attachStarterImages(db, deck.id, people, 'en', 'ar')).resolves.toBe(withPicture);
    const brother = listCards(db, deck.id).find((card) => card.term === 'brother');
    expect(brother?.imageUri).toBeNull();
    await expect(attachStarterImages(db, deck.id, people, 'en', 'ar')).resolves.toBe(0);
  });

  it('finds the pictures when another language is learnt, even for words that share a spelling', async () => {
    const db = createTestDb();
    const freetime = STARTER_DECKS.find((deck) => deck.id === 'en-a1-freetime')!;
    const { deck } = addStarterDeck(db, freetime, 'de', 'fr', 'en', fixedNow());
    const withPicture = freetime.cards.filter((card) => card.image).length;

    await expect(attachStarterImages(db, deck.id, freetime, 'de', 'fr')).resolves.toBe(withPicture);
    const films = listCards(db, deck.id).filter((card) => card.term === 'der Film');
    expect(films).toHaveLength(2);
    expect(films.every((card) => card.imageUri)).toBe(true);
  });
});
