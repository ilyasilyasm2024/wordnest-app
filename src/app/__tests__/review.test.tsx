import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { notifyChanged, type AppDatabase } from '@/db';
import { createCard } from '@/features/cards/repository';
import { setNewCardsPerDayForAllDecks } from '@/features/decks/repository';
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

function deckWith(name: string, terms: string[], newCardsPerDay = 20) {
  const deck = makeDeck(mockDb, { name, newCardsPerDay });
  terms.forEach((term, i) =>
    createCard(
      mockDb,
      deck.id,
      { term, translation: term },
      new Date(Date.now() - (terms.length - i) * 1000),
    ),
  );
  return deck;
}

async function studyAllWith(rating: 'easy' | 'good') {
  while (!screen.queryByTestId('study-summary')) {
    await fireEvent.press(await screen.findByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId(`rate-${rating}`));
  }
}

describe('Due counts on the Decks list', () => {
  it('shows new / due badges per deck and "Up to date" after studying', async () => {
    const deck = deckWith('Basics', ['a', 'b', 'c']);
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId(`deck-row-${deck.id}-new`)).toHaveTextContent('3 new');
    expect(screen.queryByTestId(`deck-row-${deck.id}-due`)).toBeNull();

    await fireEvent.press(screen.getByTestId(`deck-row-${deck.id}`));
    await fireEvent.press(await screen.findByTestId('study-deck'));
    await studyAllWith('easy');
    await fireEvent.press(screen.getByTestId('study-done')); // → deck screen
    expect(await screen.findByTestId('study-count')).toHaveTextContent(
      'Nothing to study right now',
    );

    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId(`deck-row-${deck.id}-done`)).toHaveTextContent('Up to date');
    expect(screen.queryByTestId(`deck-row-${deck.id}-new`)).toBeNull();
  });

  it('limits the new badge to the deck daily allowance', async () => {
    const deck = deckWith('Limited', ['a', 'b', 'c', 'd'], 2);
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId(`deck-row-${deck.id}-new`)).toHaveTextContent('2 new');
  });
});

describe('Review tab', () => {
  it('says there are no cards yet (with a shortcut to Decks) when the app is empty', async () => {
    await renderRouter(appRoutes, { initialUrl: '/review' });
    expect(await screen.findByTestId('review-no-cards')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('review-no-cards-action'));
    expect(await screen.findByTestId('screen-decks')).toBeOnTheScreen();
  });

  it('after a session, offers the next new words right away (no daily cap)', async () => {
    deckWith('Limited', ['a', 'b', 'c'], 1);
    await renderRouter(appRoutes, { initialUrl: '/review' });
    expect(await screen.findByTestId('review-total')).toHaveTextContent('1');
    await fireEvent.press(screen.getByTestId('study-all'));
    await studyAllWith('easy'); // a → in 4 days; the session had 1 new word
    await fireEvent.press(screen.getByTestId('study-done'));

    expect(await screen.findByTestId('review-total')).toHaveTextContent('1'); // b, the next one
  });

  it('explains "All done": when the next review is, and new words waiting when the limit is 0', async () => {
    deckWith('Limited', ['a', 'b', 'c'], 1);
    await renderRouter(appRoutes, { initialUrl: '/review' });
    await fireEvent.press(await screen.findByTestId('study-all'));
    await studyAllWith('easy'); // a → in 4 days
    await fireEvent.press(screen.getByTestId('study-done'));
    setNewCardsPerDayForAllDecks(mockDb, 0, new Date());
    notifyChanged('decks');

    expect(await screen.findByTestId('review-all-done')).toBeOnTheScreen();
    expect(screen.getByTestId('review-next-due')).toHaveTextContent('Next review in 4d');
    expect(screen.getByTestId('review-new-waiting')).toHaveTextContent(
      '2 new words waiting: set new words per session in Settings',
    );
  });

  it('totals every deck and studies them all with "Study all"', async () => {
    deckWith('One', ['a', 'b']);
    deckWith('Two', ['c']);
    await renderRouter(appRoutes, { initialUrl: '/review' });
    expect(await screen.findByTestId('review-total')).toHaveTextContent('3');
    expect(screen.getByTestId('review-new')).toHaveTextContent('3');
    expect(screen.getByTestId('review-due')).toHaveTextContent('0');

    await fireEvent.press(screen.getByTestId('study-all'));
    expect(await screen.findByTestId('remaining-new')).toHaveTextContent('3 new');
    await studyAllWith('easy');
    expect(screen.getByTestId('summary-cards')).toHaveTextContent('3');

    await fireEvent.press(screen.getByTestId('study-done'));
    expect(await screen.findByTestId('review-all-done')).toBeOnTheScreen();
  });

  it('refreshes when coming back later: cards that became due appear', async () => {
    deckWith('Timed', ['a']);
    await renderRouter(appRoutes, { initialUrl: '/review' });
    await fireEvent.press(await screen.findByTestId('study-all'));
    await studyAllWith('easy'); // due again in 4 days
    await fireEvent.press(screen.getByTestId('study-done'));
    expect(await screen.findByTestId('review-all-done')).toBeOnTheScreen();

    // 5 days later the user switches tabs and comes back.
    jest.setSystemTime(Date.now() + 5 * 24 * 60 * 60_000);
    await fireEvent.press(screen.getByTestId('tab-decks'));
    await fireEvent.press(await screen.findByTestId('tab-review'));
    expect(await screen.findByTestId('review-due')).toHaveTextContent('1');
    expect(screen.getByTestId('review-total')).toHaveTextContent('1');
  });
});
