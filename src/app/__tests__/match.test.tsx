import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { reviewLogs } from '@/db/schema';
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

const WORDS: [string, string][] = [
  ['apple', 'pomme'],
  ['pear', 'poire'],
  ['plum', 'prune'],
  ['cherry', 'cerise'],
  ['grape', 'raisin'],
  ['lemon', 'citron'],
  ['melon', 'melon jaune'],
];
const answerOf = (prompt: string) => WORDS.find(([en]) => en === prompt)![1];

function deckWith(count: number, newCardsPerDay = 20) {
  const deck = makeDeck(mockDb, { newCardsPerDay });
  WORDS.slice(0, count).forEach(([term, translation], i) =>
    createCard(mockDb, deck.id, { term, translation }, new Date(Date.now() - (count - i) * 1000)),
  );
  return deck;
}

const tileTexts = (side: 'left' | 'right') => {
  const texts: string[] = [];
  for (let i = 0; screen.queryByTestId(`match-${side}-${i}`); i++) {
    texts.push(screen.getByTestId(`match-${side}-${i}-text`).props.children as string);
  }
  return texts;
};

async function pairUp(leftIndex: number, rightText: string) {
  await fireEvent.press(screen.getByTestId(`match-left-${leftIndex}`));
  await fireEvent.press(screen.getByTestId(`match-right-${tileTexts('right').indexOf(rightText)}`));
}

async function solveBoard() {
  const left = tileTexts('left');
  for (let i = 0; i < left.length; i++) await pairUp(i, answerOf(left[i]));
}

describe('Match pairs', () => {
  it('shows a board of up to 6 pairs: words left, translations right', async () => {
    const deck = deckWith(7);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=match` });
    expect(await screen.findByTestId('study-mode-match')).toBeOnTheScreen();
    const left = tileTexts('left');
    expect(left).toHaveLength(6);
    expect(tileTexts('right').sort()).toEqual(left.map(answerOf).sort());
    expect(screen.getByTestId('match-progress')).toHaveTextContent('0 / 6 pairs');
  });

  it('solving the board rates every card and moves to the next board, then the summary', async () => {
    const deck = deckWith(7);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=match` });
    await screen.findByTestId('study-mode-match');
    await solveBoard();
    expect(screen.getByTestId('match-done')).toHaveTextContent('Well done!');
    await fireEvent.press(screen.getByTestId('match-continue'));

    const logs = mockDb.select().from(reviewLogs).all();
    expect(logs).toHaveLength(6);
    expect(logs.every((log) => log.mode === 'match')).toBe(true);

    // 1 card left (+ 3 unscored fillers), then the learning steps bring cards back until done.
    while (!screen.queryByTestId('study-summary')) {
      await solveBoard();
      await fireEvent.press(screen.getByTestId('match-continue'));
    }
    expect(screen.getByTestId('summary-cards')).toHaveTextContent('7');
  });

  it('a wrong pair flags both tiles and lowers both cards to Hard', async () => {
    const deck = deckWith(4);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=match` });
    await screen.findByTestId('study-mode-match');
    const left = tileTexts('left');
    const wrongAnswer = answerOf(left[1]);
    await pairUp(0, wrongAnswer);
    expect(screen.getByTestId('match-left-0')).not.toBeSelected();
    await solveBoard();
    await fireEvent.press(screen.getByTestId('match-continue'));

    const ratings = Object.fromEntries(
      mockDb
        .select()
        .from(reviewLogs)
        .all()
        .map((log) => [log.cardId, log.rating]),
    );
    expect(Object.values(ratings).filter((r) => r === 'hard')).toHaveLength(2);
  });

  it('fills a small board with unscored pairs from the deck', async () => {
    const deck = deckWith(5, 1); // only 1 new card allowed today
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=match` });
    await screen.findByTestId('study-mode-match');
    expect(tileTexts('left')).toHaveLength(4);
    await solveBoard();
    await fireEvent.press(screen.getByTestId('match-continue'));
    expect(mockDb.select().from(reviewLogs).all()).toHaveLength(1);
  });

  it('needs at least 4 cards in the picker', async () => {
    const small = deckWith(3);
    await renderRouter(appRoutes, { initialUrl: `/deck/${small.id}` });
    expect(await screen.findByTestId('mode-option-match')).toBeDisabled();
    expect(screen.getByTestId('mode-option-match-reason')).toHaveTextContent(
      'Needs at least 4 cards',
    );
  });
});
