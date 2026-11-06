import { waitFor } from '@testing-library/react-native';

import { listCards } from '@/features/cards/repository';
import { getSetting } from '@/features/settings/repository';
import { createTestDb, fixedNow, renderWithProviders } from '@/test-utils';

import { STARTER_DECKS } from '../decks';
import { useStarterImagesRestore } from '../hooks';
import { addStarterDeck } from '../repository';

jest.mock('expo-asset', () => ({
  Asset: {
    fromModule: (module: number) => {
      const asset = {
        uri: `asset://${module}`,
        localUri: null as string | null,
        downloaded: false,
        downloadAsync: async () => {
          asset.localUri = `file:///bundle/asset-${module}.webp`;
          asset.downloaded = true;
          return asset;
        },
      };
      return asset;
    },
  },
}));

function Restore() {
  useStarterImagesRestore();
  return null;
}

const greetings = STARTER_DECKS.find((deck) => deck.id === 'en-a1-greetings')!;

describe('useStarterImagesRestore', () => {
  it('gives starter decks their pictures once, then never again', async () => {
    const db = createTestDb();
    const { deck } = addStarterDeck(db, greetings, 'en', 'fr', 'en', fixedNow());

    renderWithProviders(<Restore />, { db });
    await waitFor(() => expect(getSetting(db, 'starterImagesRestored')).toBe(true));
    expect(getSetting(db, 'starterArticlesRefreshed')).toBe(true);
    expect(listCards(db, deck.id).every((card) => card.imageUri)).toBe(true);

    // A picture the user removes afterwards is not put back on the next start.
    const [first] = listCards(db, deck.id);
    db.run(`UPDATE cards SET image_uri = NULL WHERE id = '${first!.id}'`);
    renderWithProviders(<Restore />, { db });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(listCards(db, deck.id).find((card) => card.id === first!.id)?.imageUri).toBeNull();
  });
});
