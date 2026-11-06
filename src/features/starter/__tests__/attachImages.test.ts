import { listCards } from '@/features/cards/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { attachStarterImages, restoreStarterImages } from '../attachImages';
import { STARTER_DECKS } from '../decks';
import { addStarterDeck } from '../repository';
import { STARTER_IMAGES } from '../images';

// Bundled assets: "downloading" one gives a local file URI named after the module number.
// `mockStoreBuild` mimics an Android store build: an image asset is only a resource name and already
// counts as downloaded, so downloadAsync does nothing until `downloaded` is reset.
let mockStoreBuild = false;
let mockFailing: number | null = null;
jest.mock('expo-asset', () => ({
  Asset: {
    fromModule: (module: number) => {
      const asset = {
        uri: mockStoreBuild ? `assets_starter_${module}` : `asset://${module}`,
        localUri: mockStoreBuild ? `assets_starter_${module}` : (null as string | null),
        downloaded: mockStoreBuild,
        downloadAsync: async () => {
          if (asset.downloaded) return asset;
          if (module === mockFailing) throw new Error('missing');
          asset.localUri = `file:///bundle/asset-${module}.webp`;
          asset.downloaded = true;
          return asset;
        },
      };
      return asset;
    },
  },
}));

afterEach(() => {
  mockStoreBuild = false;
  mockFailing = null;
});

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

  it('copies the pictures in an Android store build, where assets are only resource names', async () => {
    mockStoreBuild = true;
    const db = createTestDb();
    const { deck } = addStarterDeck(db, greetings, 'en', 'fr', 'en', fixedNow());

    await expect(attachStarterImages(db, deck.id, greetings, 'en', 'fr')).resolves.toBe(21);
    const cards = listCards(db, deck.id);
    expect(cards.every((card) => card.imageUri?.startsWith('file:///document/card-images/'))).toBe(
      true,
    );
  });

  it('still gives the other cards their picture when one picture fails', async () => {
    const db = createTestDb();
    const { deck } = addStarterDeck(db, greetings, 'en', 'fr', 'en', fixedNow());
    const first = greetings.cards.find((card) => card.image)!;
    mockFailing = STARTER_IMAGES[first.image!]!;

    await expect(attachStarterImages(db, deck.id, greetings, 'en', 'fr')).resolves.toBe(20);
    expect(listCards(db, deck.id).find((card) => card.term === first.term)?.imageUri).toBeNull();
  });
});

describe('restoreStarterImages', () => {
  it('gives starter decks already added without pictures their pictures, copies included', async () => {
    const db = createTestDb();
    const one = addStarterDeck(db, greetings, 'en', 'fr', 'fr', fixedNow()).deck;
    const two = addStarterDeck(db, greetings, 'en', 'fr', 'fr', fixedNow()).deck;
    const german = addStarterDeck(db, people, 'de', 'ar', 'en', fixedNow()).deck;
    expect(two.name).toMatch(/\(2\)$/);
    const withPicture = people.cards.filter((card) => card.image).length;

    await expect(restoreStarterImages(db)).resolves.toBe(21 + 21 + withPicture);
    for (const deck of [one, two]) {
      expect(listCards(db, deck.id).every((card) => card.imageUri)).toBe(true);
    }
    expect(listCards(db, german.id).filter((card) => card.imageUri)).toHaveLength(withPicture);
    await expect(restoreStarterImages(db)).resolves.toBe(0);
  });

  it('leaves decks the user made alone', async () => {
    const db = createTestDb();
    await expect(restoreStarterImages(db)).resolves.toBe(0);
  });
});
