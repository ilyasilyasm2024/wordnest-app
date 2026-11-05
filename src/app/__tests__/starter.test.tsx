import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { listCards } from '@/features/cards/repository';
import { listDecks } from '@/features/decks/repository';
import { STARTER_DECKS } from '@/features/starter/decks';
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

const essential = STARTER_DECKS.find((deck) => deck.id === 'essential-words')!;

describe('Starter decks', () => {
  it('adds "100 essential words" in one tap from the empty Decks tab and opens it', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('open-starter-empty'));
    await fireEvent.press(await screen.findByTestId('starter-target-fr'));
    expect(screen.getByTestId('starter-essential-words-preview')).toHaveTextContent(/time → temps/);
    await fireEvent.press(screen.getByTestId('starter-essential-words-add'));

    expect(await screen.findByTestId('deck-title')).toHaveTextContent(
      '100 essential English words',
    );
    const [deck] = listDecks(mockDb);
    expect(deck).toMatchObject({ targetLang: 'fr', cardCount: 100 });
    expect(listCards(mockDb, deck.id).find((card) => card.term === 'bread')?.translation).toBe(
      'pain',
    );
    expect(screen.getByTestId('study-count')).toHaveTextContent('7 cards to study'); // new words per session
  });

  it('shows which decks are already added and offers a copy', async () => {
    await renderRouter(appRoutes, { initialUrl: '/starter' });
    await fireEvent.press(await screen.findByTestId('starter-everyday-verbs-add'));
    await screen.findByTestId('deck-title');

    await renderRouter(appRoutes, { initialUrl: '/starter' });
    expect(await screen.findByTestId('starter-everyday-verbs-added')).toBeOnTheScreen();
    expect(screen.getByTestId('starter-everyday-verbs-add')).toHaveTextContent(/Add a copy/);
    expect(screen.queryByTestId('starter-travel-phrases-added')).toBeNull();
    expect(essential.cards).toHaveLength(100);
  });

  it('is reachable from a non-empty Decks list too', async () => {
    await renderRouter(appRoutes, { initialUrl: '/starter' });
    await fireEvent.press(await screen.findByTestId('starter-travel-phrases-add'));
    await screen.findByTestId('deck-title');
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId('open-starter')).toBeOnTheScreen();
  });
});
