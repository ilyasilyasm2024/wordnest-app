import { eq } from 'drizzle-orm';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { cardProgress, reviewLogs } from '@/db/schema';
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

/** Words with `mistakes` past "again" answers (2 → Medium, 4 → Difficult, 7 → Very difficult). */
function seed() {
  const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
  const word = (term: string, mistakes: number) => {
    const card = createCard(mockDb, deck.id, { term, translation: `${term}-t` }, new Date());
    for (let i = 0; i < mistakes; i += 1) {
      makeReviewLog(mockDb, {
        cardId: card.id,
        rating: 'again',
        reviewedAt: new Date(Date.now() - (i + 2) * DAY),
      });
    }
    return card;
  };
  const cards = {
    easy: word('easy', 0),
    medium: word('medium', 2),
    hard1: word('hardA', 4),
    hard2: word('hardB', 5),
  };
  mockDb
    .update(cardProgress)
    .set({ state: 'review', intervalDays: 5, dueAt: new Date(Date.now() + 5 * DAY) })
    .run();
  return cards;
}

describe('Review tab — difficult words', () => {
  it('shows each badge with its number of words', async () => {
    seed();
    await renderRouter(appRoutes, { initialUrl: '/review' });
    expect(await screen.findByTestId('review-level-1')).toHaveTextContent(/^1/);
    expect(screen.getByTestId('review-level-2')).toHaveTextContent(/^2/);
    expect(screen.getByTestId('review-level-3')).toHaveTextContent(/^0/);
    expect(screen.getByTestId('review-level-3')).toBeDisabled();
  });

  it('tapping a badge reviews only those words, without changing their schedule', async () => {
    const cards = seed();
    const logsBefore = mockDb.select().from(reviewLogs).all().length;
    await renderRouter(appRoutes, { initialUrl: '/review' });
    await fireEvent.press(await screen.findByTestId('review-level-2'));
    expect(await screen.findByTestId('practice-badge')).toHaveTextContent(
      'Friendly review · Difficult',
    );

    const seen: string[] = [];
    for (let i = 0; i < 2; i += 1) {
      seen.push(String((await screen.findByTestId('card-front-term')).props.children));
      await fireEvent.press(screen.getByTestId('show-answer'));
      expect(screen.queryByTestId('rate-good-interval')).toBeNull(); // no "4d" labels here
      await fireEvent.press(screen.getByTestId('rate-good'));
    }
    expect(seen.sort()).toEqual(['hardA', 'hardB']);
    expect(await screen.findByTestId('study-summary')).toBeOnTheScreen();
    expect(mockDb.select().from(reviewLogs).all()).toHaveLength(logsBefore);
    expect(
      mockDb.select().from(cardProgress).where(eq(cardProgress.cardId, cards.hard1.id)).get(),
    ).toMatchObject({
      intervalDays: 5,
    });
  });
});
