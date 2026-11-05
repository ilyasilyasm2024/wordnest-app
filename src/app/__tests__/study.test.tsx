import { eq } from 'drizzle-orm';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { cardProgress, reviewLogs } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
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

/** A deck with the given words (oldest first), created just before "now". */
function deckWith(words: [string, string, string?][], newCardsPerDay = 20) {
  const deck = makeDeck(mockDb, { newCardsPerDay });
  words.forEach(([term, translation, example], index) =>
    createCard(
      mockDb,
      deck.id,
      { term, translation, example },
      new Date(Date.now() - (words.length - index) * 1000),
    ),
  );
  return deck;
}

const logs = () => mockDb.select().from(reviewLogs).all();

async function flipAndRate(rating: 'again' | 'hard' | 'good' | 'easy') {
  await fireEvent.press(await screen.findByTestId('show-answer'));
  await fireEvent.press(await screen.findByTestId(`rate-${rating}`));
}

describe('Study (flashcards)', () => {
  it('starts from the deck screen, which shows how many cards are waiting', async () => {
    const deck = deckWith([
      ['apple', 'تفاحة'],
      ['pear', 'إجاصة'],
      ['plum', 'برقوق'],
    ]);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    expect(await screen.findByTestId('study-count')).toHaveTextContent('3 cards to study');
    await fireEvent.press(screen.getByTestId('study-deck'));
    expect(await screen.findByTestId('screen-study')).toBeOnTheScreen();
    expect(screen.getByTestId('remaining-new')).toHaveTextContent('3 new');
  });

  it('shows the term first and reveals translation and example on flip', async () => {
    const deck = deckWith([['apple', 'تفاحة', 'I eat an apple.']]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });

    expect(await screen.findByTestId('card-front-term')).toHaveTextContent('apple');
    expect(screen.queryByTestId('card-back')).toBeNull();
    expect(screen.queryByTestId('rate-good')).toBeNull();

    await fireEvent.press(screen.getByTestId('flip-card'));
    expect(screen.getByTestId('card-back-translation')).toHaveTextContent('تفاحة');
    expect(screen.getByTestId('card-extras-example')).toHaveTextContent('I eat an apple.');
  });

  it('labels the rating buttons with when the card would come back', async () => {
    const deck = deckWith([['apple', 'تفاحة']]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('show-answer'));
    expect(screen.getByTestId('rate-again-interval')).toHaveTextContent('1m');
    expect(screen.getByTestId('rate-hard-interval')).toHaveTextContent('6m');
    expect(screen.getByTestId('rate-good-interval')).toHaveTextContent('10m');
    expect(screen.getByTestId('rate-easy-interval')).toHaveTextContent('4d');
  });

  it('brings an "Again" card back later in the session', async () => {
    const deck = deckWith([
      ['a', '1'],
      ['b', '2'],
    ]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    expect(await screen.findByTestId('card-front-term')).toHaveTextContent('a');
    await flipAndRate('again');
    expect(screen.getByTestId('card-front-term')).toHaveTextContent('b');
    expect(screen.getByTestId('remaining-new')).toHaveTextContent('1 new');
    expect(screen.getByTestId('remaining-review')).toHaveTextContent('1 to review');
    await flipAndRate('easy');
    expect(screen.getByTestId('card-front-term')).toHaveTextContent('a');
  });

  it('finishes with a summary and saves every answer', async () => {
    const deck = deckWith([
      ['a', '1'],
      ['b', '2'],
      ['c', '3'],
    ]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await flipAndRate('easy');
    await flipAndRate('again'); // b comes back
    await flipAndRate('easy'); // c
    await flipAndRate('easy'); // b again

    expect(await screen.findByTestId('study-summary')).toBeOnTheScreen();
    expect(screen.getByTestId('summary-cards')).toHaveTextContent('3');
    expect(screen.getByTestId('summary-accuracy')).toHaveTextContent('75%');
    expect(logs().map((log) => log.rating)).toEqual(['easy', 'again', 'easy', 'easy']);
    expect(logs().every((log) => log.mode === 'flashcard')).toBe(true);
    const states = mockDb
      .select()
      .from(cardProgress)
      .all()
      .map((p) => p.state);
    expect(states).toEqual(['review', 'review', 'review']);
  });

  it('returns to the deck from the summary, which now has nothing to study', async () => {
    const deck = deckWith([['a', '1']]);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId('study-deck'));
    await flipAndRate('easy');
    await fireEvent.press(await screen.findByTestId('study-done'));

    expect(await screen.findByTestId('screen-deck')).toBeOnTheScreen();
    expect(screen.getByTestId('study-count')).toHaveTextContent('Nothing to study right now');
    expect(screen.getByTestId('study-deck')).toBeDisabled();
  });

  it('keeps answers when leaving mid-session: already-rated cards are not asked again', async () => {
    const deck = deckWith([
      ['a', '1'],
      ['b', '2'],
      ['c', '3'],
    ]);
    const first = await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await flipAndRate('easy'); // a done for 4 days
    await fireEvent.press(screen.getByTestId('study-close'));
    await first.unmount();

    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    expect(await screen.findByTestId('remaining-new')).toHaveTextContent('2 new');
    expect(screen.getByTestId('card-front-term')).toHaveTextContent('b');
  });

  it('respects the new words per session, and the next session brings the next ones', async () => {
    const deck = deckWith(
      [
        ['a', '1'],
        ['b', '2'],
        ['c', '3'],
      ],
      2,
    );
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    expect(await screen.findByTestId('remaining-new')).toHaveTextContent('2 new');
    await flipAndRate('easy');
    await flipAndRate('easy');
    expect(await screen.findByTestId('study-summary')).toBeOnTheScreen();
    const unstudied = mockDb.select().from(cardProgress).where(eq(cardProgress.state, 'new')).all();
    expect(unstudied).toHaveLength(1);

    await fireEvent.press(screen.getByTestId('study-done'));
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` }); // same day
    expect(await screen.findByTestId('remaining-new')).toHaveTextContent('1 new');
    expect(screen.getByTestId('card-front-term')).toHaveTextContent('c');
  });

  it('shows a friendly message when there is nothing to study', async () => {
    const deck = deckWith([]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    expect(await screen.findByTestId('study-nothing')).toBeOnTheScreen();
    expect(screen.getByText('Nothing to study right now')).toBeOnTheScreen();
  });
});
