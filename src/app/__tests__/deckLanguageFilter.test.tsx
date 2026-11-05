import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { notifyChanged, type AppDatabase } from '@/db';
import { deleteDeck } from '@/features/decks/repository';
import { createTestDb, makeDeck } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';

let mockDb: AppDatabase;
jest.mock('@/db/DatabaseGate', () => {
  const { createElement } = jest.requireActual('react');
  const { DbProvider } = jest.requireActual('@/db/DbProvider');
  return {
    DatabaseGate: ({ children }: { children: unknown }) =>
      createElement(DbProvider, { db: mockDb }, children),
  };
});

beforeEach(() => {
  mockDb = createTestDb();
});

const row = (id: string) => screen.queryByTestId(`deck-row-${id}`);

describe('Decks — filter by language', () => {
  it('has no filter while every deck learns the same pair', async () => {
    makeDeck(mockDb, { sourceLang: 'en', targetLang: 'fr' });
    makeDeck(mockDb, { sourceLang: 'en', targetLang: 'fr' });
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId('decks-list')).toBeOnTheScreen();
    expect(screen.queryByTestId('deck-language-filter')).toBeNull();
  });

  it('offers All plus one chip per pair and shows only the chosen pair', async () => {
    const enFr = makeDeck(mockDb, { name: 'A', sourceLang: 'en', targetLang: 'fr' });
    const frEn = makeDeck(mockDb, { name: 'B', sourceLang: 'fr', targetLang: 'en' });
    const arEn = makeDeck(mockDb, { name: 'C', sourceLang: 'ar', targetLang: 'en' });
    await renderRouter(appRoutes, { initialUrl: '/' });

    expect(await screen.findByTestId('deck-filter-all')).toBeSelected();
    expect(screen.getByTestId('deck-filter-en-fr')).toHaveTextContent('English → French');
    expect(screen.getByTestId('deck-filter-fr-en')).toHaveTextContent('French → English');
    expect(screen.getByTestId('deck-filter-ar-en')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('deck-filter-fr-en'));
    expect(screen.getByTestId('deck-filter-fr-en')).toBeSelected();
    expect(row(frEn.id)).toBeOnTheScreen();
    expect(row(enFr.id)).toBeNull();
    expect(row(arEn.id)).toBeNull();

    await fireEvent.press(screen.getByTestId('deck-filter-all'));
    for (const deck of [enFr, frEn, arEn]) expect(row(deck.id)).toBeOnTheScreen();
  });

  it('goes back to All when the last deck of the chosen pair is deleted', async () => {
    const enFr = makeDeck(mockDb, { sourceLang: 'en', targetLang: 'fr' });
    const frEn = makeDeck(mockDb, { sourceLang: 'fr', targetLang: 'en' });
    const arEn = makeDeck(mockDb, { sourceLang: 'ar', targetLang: 'en' });
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('deck-filter-ar-en'));

    await act(async () => {
      deleteDeck(mockDb, arEn.id, new Date());
      notifyChanged('decks');
    });

    expect(await screen.findByTestId('deck-filter-all')).toBeSelected();
    expect(row(enFr.id)).toBeOnTheScreen();
    expect(row(frEn.id)).toBeOnTheScreen();
  });
});
