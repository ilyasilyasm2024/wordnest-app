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

const greetings = STARTER_DECKS.find((deck) => deck.id === 'en-a1-greetings')!;

describe('Starter decks', () => {
  it('adds "English A1 · Greetings" in one tap from the empty Decks tab and opens it', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('open-starter-empty'));
    await fireEvent.press(await screen.findByTestId('starter-target-fr'));
    expect(screen.getByTestId('starter-en-a1-greetings-preview')).toHaveTextContent(
      /hello → Bonjour/,
    );
    await fireEvent.press(screen.getByTestId('starter-en-a1-greetings-add'));

    expect(await screen.findByTestId('deck-title')).toHaveTextContent('English A1 · Greetings');
    const [deck] = listDecks(mockDb);
    expect(deck).toMatchObject({ targetLang: 'fr', cardCount: greetings.cards.length });
    expect(listCards(mockDb, deck.id).find((card) => card.term === 'thank you')?.translation).toBe(
      'Merci',
    );
    expect(screen.getByTestId('study-count')).toHaveTextContent('7 cards to study'); // new words per session
  });

  it('can translate into German', async () => {
    await renderRouter(appRoutes, { initialUrl: '/starter' });
    await fireEvent.press(await screen.findByTestId('starter-target-de'));
    expect(screen.getByTestId('starter-target-de')).toBeSelected();
    expect(screen.getByTestId('starter-en-a1-greetings-preview')).toHaveTextContent(
      /hello → Hallo/,
    );
    await fireEvent.press(screen.getByTestId('starter-en-a1-greetings-add'));

    await screen.findByTestId('deck-title');
    const [deck] = listDecks(mockDb);
    expect(deck).toMatchObject({ sourceLang: 'en', targetLang: 'de' });
    expect(listCards(mockDb, deck.id).find((card) => card.term === 'thank you')?.translation).toBe(
      'Danke',
    );
  });

  it('learns another language: the translation choices are the three other languages', async () => {
    await renderRouter(appRoutes, { initialUrl: '/starter' });
    expect(await screen.findByTestId('starter-source-en')).toBeSelected();
    expect(screen.queryByTestId('starter-target-en')).toBeNull();

    await fireEvent.press(screen.getByTestId('starter-source-ar'));
    expect(screen.queryByTestId('starter-target-ar')).toBeNull();
    expect(screen.getByTestId('starter-target-en')).toBeSelected(); // Arabic was the translation
    await fireEvent.press(screen.getByTestId('starter-target-de'));
    expect(screen.getByTestId('starter-en-a1-greetings-preview')).toHaveTextContent(
      /مرحبًا → Hallo/,
    );
    expect(screen.getByText('Arabic · Greetings')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('starter-en-a1-greetings-add'));

    await screen.findByTestId('deck-title');
    const [deck] = listDecks(mockDb);
    expect(deck).toMatchObject({ name: 'Arabic · Greetings', sourceLang: 'ar', targetLang: 'de' });
    expect(listCards(mockDb, deck.id).find((card) => card.term === 'شكرًا')?.translation).toBe(
      'Danke',
    );
  });

  it('shows which decks are already added and offers a copy', async () => {
    await renderRouter(appRoutes, { initialUrl: '/starter' });
    await fireEvent.press(await screen.findByTestId('starter-en-a1-actions-add'));
    await screen.findByTestId('deck-title');

    await renderRouter(appRoutes, { initialUrl: '/starter' });
    expect(await screen.findByTestId('starter-en-a1-actions-added')).toBeOnTheScreen();
    expect(screen.getByTestId('starter-en-a1-actions-add')).toHaveTextContent(/Add a copy/);
    expect(screen.queryByTestId('starter-en-a1-travel-added')).toBeNull();
    expect(STARTER_DECKS).toHaveLength(20);
  });

  it('is reachable from a non-empty Decks list too', async () => {
    await renderRouter(appRoutes, { initialUrl: '/starter' });
    await fireEvent.press(await screen.findByTestId('starter-en-a1-travel-add'));
    await screen.findByTestId('deck-title');
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId('open-starter')).toBeOnTheScreen();
  });
});
