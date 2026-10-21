import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { createCard } from '@/features/cards/repository';
import { setSetting } from '@/features/settings/repository';
import { createTestDb, makeDeck, makeReviewLog } from '@/test-utils';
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

const DAY = 86_400_000;

beforeEach(() => {
  mockDb = createTestDb();
  setSetting(mockDb, 'dailyGoal', 5, new Date());
});

function deckWith(count: number) {
  const deck = makeDeck(mockDb);
  const cards = Array.from({ length: count }, (_, i) =>
    createCard(
      mockDb,
      deck.id,
      { term: `w${i}`, translation: `t${i}` },
      new Date(Date.now() - (count - i) * 1000),
    ),
  );
  return { deck, cards };
}

function answered(cardId: string, count: number, at: number) {
  for (let i = 0; i < count; i += 1)
    makeReviewLog(mockDb, { cardId, reviewedAt: new Date(at - i) });
}

async function rateEasy() {
  await fireEvent.press(await screen.findByTestId('show-answer'));
  await fireEvent.press(await screen.findByTestId('rate-easy'));
}

describe('Daily goal & streak', () => {
  it("shows today's progress and the streak on the Decks tab", async () => {
    const { cards } = deckWith(1);
    answered(cards[0].id, 5, Date.now() - DAY);
    answered(cards[0].id, 5, Date.now() - 2 * DAY);
    answered(cards[0].id, 2, Date.now());
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId('daily-goal-progress')).toHaveTextContent('2 / 5 today');
    expect(screen.getByTestId('streak-current')).toHaveTextContent('2 days');
    expect(screen.getByTestId('daily-goal-status')).toHaveTextContent(
      '3 answers to reach your goal · Best: 2 days',
    );
  });

  it('celebrates when the goal is reached during a session, and the streak goes up', async () => {
    const { deck, cards } = deckWith(6);
    answered(cards[5].id, 5, Date.now() - DAY);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    for (let i = 0; i < 4; i += 1) await rateEasy();
    expect(screen.queryByTestId('goal-reached')).toBeNull();
    await rateEasy();
    expect(await screen.findByTestId('goal-reached')).toHaveTextContent(
      /Daily goal reached! 🔥 2-day streak/,
    );
    await rateEasy();
    expect(await screen.findByTestId('daily-goal-progress')).toHaveTextContent('6 / 5 today');
    expect(screen.getByTestId('daily-goal-status')).toHaveTextContent(
      'Daily goal reached! · Best: 2 days',
    );
  });

  it('does not celebrate again when the goal was already met', async () => {
    const { deck, cards } = deckWith(2);
    answered(cards[1].id, 5, Date.now());
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await rateEasy();
    expect(screen.queryByTestId('goal-reached')).toBeNull();
  });
});
