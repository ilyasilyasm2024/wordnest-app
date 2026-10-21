import { eq } from 'drizzle-orm';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { cardProgress } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { createTestDb } from '@/test-utils';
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

function seed() {
  const deck = createDeck(
    mockDb,
    { name: 'Fruits', sourceLang: 'en', targetLang: 'fr' },
    new Date(),
  );
  const words: [string, string][] = [
    ['apple', 'pomme'],
    ['café', 'coffee'],
    ['banana', 'banane'],
  ];
  const created = words.map(([term, translation], i) =>
    createCard(
      mockDb,
      deck.id,
      { term, translation },
      new Date(Date.now() - (words.length - i) * 1000),
    ),
  );
  return { deck, created };
}

const terms = () => ['apple', 'café', 'banana'].filter((term) => screen.queryByText(term) !== null);

async function typeSearch(text: string, testID = 'card-search-input') {
  await fireEvent.changeText(screen.getByTestId(testID), text);
  await act(async () => {
    jest.advanceTimersByTime(300); // debounce
  });
}

describe('Search in a deck', () => {
  it('filters as you type (accent-insensitive), shows the count, and clears', async () => {
    const { deck } = seed();
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    expect(await screen.findByTestId('card-result-count')).toHaveTextContent('3 results');

    await typeSearch('cafe');
    expect(terms()).toEqual(['café']);
    expect(screen.getByTestId('card-result-count')).toHaveTextContent('1 result');

    await typeSearch('zzz');
    expect(screen.getByTestId('cards-no-results')).toHaveTextContent('No words match');

    await fireEvent.press(screen.getByTestId('card-search-clear'));
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(terms()).toHaveLength(3);
  });

  it('filters mastered words and sorts A–Z', async () => {
    const { deck, created } = seed();
    mockDb
      .update(cardProgress)
      .set({ state: 'review', intervalDays: 30 })
      .where(eq(cardProgress.cardId, created[2].id))
      .run();
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId('filter-status-mastered'));
    expect(terms()).toEqual(['banana']);

    await fireEvent.press(screen.getByTestId('filter-status-all'));
    await fireEvent.press(screen.getByTestId('sort-az'));
    const order = screen.getAllByText(/^(apple|café|banana)$/).map((node) => node.props.children);
    expect(order).toEqual(['apple', 'banana', 'café']);
  });
});

describe('Global search', () => {
  it('opens from the Decks tab and finds words across decks', async () => {
    seed();
    const other = createDeck(
      mockDb,
      { name: 'Books', sourceLang: 'en', targetLang: 'ar' },
      new Date(),
    );
    const book = createCard(mockDb, other.id, { term: 'book', translation: 'كِتَاب' }, new Date());
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('open-search'));
    expect(await screen.findByTestId('search-idle')).toBeOnTheScreen();

    await typeSearch('كتاب', 'global-search-input');
    expect(screen.getByTestId('global-result-count')).toHaveTextContent('1 result');
    expect(screen.getByTestId(`card-row-${book.id}-deck`)).toHaveTextContent('Books');

    await fireEvent.press(screen.getByTestId(`card-row-${book.id}`));
    expect(await screen.findByTestId('screen-card-edit')).toBeOnTheScreen();
  });

  it('says when nothing matches', async () => {
    seed();
    await renderRouter(appRoutes, { initialUrl: '/search' });
    await typeSearch('nothing-like-this', 'global-search-input');
    expect(screen.getByTestId('global-no-results')).toBeOnTheScreen();
  });
});
