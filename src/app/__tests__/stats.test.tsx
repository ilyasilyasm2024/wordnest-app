import { eq } from 'drizzle-orm';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { cardProgress } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { createTestDb, makeReviewLog } from '@/test-utils';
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
});

function seed() {
  const verbs = createDeck(
    mockDb,
    { name: 'Verbs', sourceLang: 'en', targetLang: 'fr' },
    new Date(),
  );
  const food = createDeck(mockDb, { name: 'Food', sourceLang: 'en', targetLang: 'fr' }, new Date());
  const go = createCard(mockDb, verbs.id, { term: 'go', translation: 'aller' }, new Date());
  createCard(mockDb, verbs.id, { term: 'eat', translation: 'manger' }, new Date());
  const bread = createCard(mockDb, food.id, { term: 'bread', translation: 'pain' }, new Date());
  mockDb
    .update(cardProgress)
    .set({ state: 'review', intervalDays: 30, lapses: 2, dueAt: new Date(Date.now() + 2 * DAY) })
    .where(eq(cardProgress.cardId, go.id))
    .run();
  makeReviewLog(mockDb, { cardId: go.id, rating: 'good', reviewedAt: new Date() });
  makeReviewLog(mockDb, { cardId: go.id, rating: 'again', reviewedAt: new Date(Date.now() - DAY) });
  makeReviewLog(mockDb, { cardId: bread.id, rating: 'easy', reviewedAt: new Date() });
  return { verbs, food, go };
}

describe('Statistics screen', () => {
  it('shows an empty state for a new user without crashing', async () => {
    await renderRouter(appRoutes, { initialUrl: '/stats' });
    expect(await screen.findByTestId('stats-empty')).toBeOnTheScreen();
  });

  it('matches what was studied, for all decks', async () => {
    const { verbs, food, go } = seed();
    await renderRouter(appRoutes, { initialUrl: '/stats' });
    expect(await screen.findByTestId('stats-totals')).toHaveTextContent(/^3 words/);
    expect(screen.getByTestId('stats-new')).toHaveTextContent('2');
    expect(screen.getByTestId('stats-mastered')).toHaveTextContent('1');
    expect(screen.getByTestId('stats-activity-total')).toHaveTextContent(
      '3 answers in the last 30 days',
    );
    expect(screen.getByTestId('stats-accuracy-recent')).toHaveTextContent('67%');
    expect(screen.getByTestId(`stats-accuracy-${verbs.id}`)).toHaveTextContent('50%');
    expect(screen.getByTestId(`stats-accuracy-${food.id}`)).toHaveTextContent('100%');
    expect(screen.getByTestId('stats-forecast-total')).toHaveTextContent(
      '1 review in the next 14 days',
    );
    expect(screen.getByTestId(`stats-hard-${go.id}`)).toHaveTextContent('go → allerforgotten 2×');
    expect(screen.getByTestId('daily-goal-card')).toBeOnTheScreen();
    expect(screen.getByTestId('stats-heatmap')).toBeOnTheScreen();
  });

  it('filters by deck', async () => {
    const { food } = seed();
    await renderRouter(appRoutes, { initialUrl: '/stats' });
    await fireEvent.press(await screen.findByTestId(`stats-deck-${food.id}`));
    expect(screen.getByTestId('stats-totals')).toHaveTextContent(/^1 word/);
    expect(screen.getByTestId('stats-accuracy-recent')).toHaveTextContent('100%');
    expect(screen.getByTestId('stats-hardest-none')).toBeOnTheScreen();
    expect(screen.queryByTestId('daily-goal-card')).toBeNull();
    await fireEvent.press(screen.getByTestId('stats-deck-all'));
    expect(screen.getByTestId('stats-totals')).toHaveTextContent(/^3 words/);
  });
});
