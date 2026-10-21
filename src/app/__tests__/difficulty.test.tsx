import { eq } from 'drizzle-orm';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { cardProgress } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { getSetting } from '@/features/settings/repository';
import { createTestDb, makeDeck, makeReviewLog } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';
import { openSection } from '@/test-utils/settings';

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

const DAY = 24 * 60 * 60 * 1000;

function deckWith(terms: string[]) {
  const deck = makeDeck(mockDb);
  const cards = terms.map((term, i) =>
    createCard(
      mockDb,
      deck.id,
      { term, translation: `${term}-t` },
      new Date(Date.now() - (terms.length - i) * 1000),
    ),
  );
  return { deck, cards };
}

function addMistakes(cardId: string, count: number) {
  for (let i = 0; i < count; i++) {
    makeReviewLog(mockDb, {
      cardId,
      rating: 'again',
      reviewedAt: new Date(Date.now() - DAY - i * 1000),
    });
  }
}

async function rate(rating: 'again' | 'hard' | 'good' | 'easy') {
  await fireEvent.press(await screen.findByTestId('show-answer'));
  await fireEvent.press(screen.getByTestId(`rate-${rating}`));
}

describe('Difficult words', () => {
  it('lists missed words in the summary with mistakes, badge and next review', async () => {
    const { deck, cards } = deckWith(['apple', 'pear']);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await rate('again'); // apple ×1 (comes back)
    await rate('easy'); // pear
    await rate('again'); // apple ×2 → Medium
    await rate('easy'); // apple graduates (capped by Medium: ≤ 7 days)

    const apple = cards[0];
    expect(await screen.findByTestId('summary-missed')).toBeOnTheScreen();
    expect(screen.getByTestId(`missed-${apple.id}-count`)).toHaveTextContent('2 mistakes');
    expect(screen.getByTestId(`missed-${apple.id}-badge`)).toHaveTextContent('Medium');
    expect(screen.getByTestId(`missed-${apple.id}-next`)).toHaveTextContent(
      /^Next review in \d+d$/,
    );
    expect(screen.queryByTestId(`missed-${cards[1].id}`)).toBeNull();
  });

  it('shows no missed section after a perfect session', async () => {
    const { deck } = deckWith(['apple']);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await rate('easy');
    expect(await screen.findByTestId('study-summary')).toBeOnTheScreen();
    expect(screen.queryByTestId('summary-missed')).toBeNull();
  });

  it('a "Very difficult" word comes back within 1 day even when answered Easy', async () => {
    const { deck, cards } = deckWith(['ubiquitous']);
    addMistakes(cards[0].id, 7);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await rate('easy'); // SM-2 alone would say 4 days
    const progress = mockDb
      .select()
      .from(cardProgress)
      .where(eq(cardProgress.cardId, cards[0].id))
      .get()!;
    expect(progress.dueAt.getTime() - Date.now()).toBeLessThanOrEqual(DAY);
  });

  it('shows badges on the deck cards list', async () => {
    const { deck, cards } = deckWith(['easy-word', 'medium-word', 'hard-word', 'awful-word']);
    addMistakes(cards[1].id, 2);
    addMistakes(cards[2].id, 4);
    addMistakes(cards[3].id, 7);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    expect(await screen.findByTestId(`card-row-${cards[1].id}-badge`)).toHaveTextContent('Medium');
    expect(screen.getByTestId(`card-row-${cards[2].id}-badge`)).toHaveTextContent('Difficult');
    expect(screen.getByTestId(`card-row-${cards[3].id}-badge`)).toHaveTextContent('Very difficult');
    expect(screen.queryByTestId(`card-row-${cards[0].id}-badge`)).toBeNull();
  });
});

describe('Difficult words settings', () => {
  it('edits thresholds and days, keeping Medium < Difficult < Very difficult', async () => {
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('difficulty');
    expect(await screen.findByTestId('difficulty-1-mistakes-value')).toHaveTextContent('2');

    await fireEvent.press(screen.getByTestId('difficulty-1-mistakes-plus')); // 3
    expect(getSetting(mockDb, 'difficulty').badges[0].mistakes).toBe(3);
    // Medium cannot reach Difficult (4): the + button is disabled at 3.
    expect(screen.getByTestId('difficulty-1-mistakes-plus')).toBeDisabled();
    // Difficult cannot go below Medium + 1.
    expect(screen.getByTestId('difficulty-2-mistakes-minus')).toBeDisabled();

    await fireEvent.press(screen.getByTestId('difficulty-3-days-plus')); // 2 days
    await fireEvent.press(screen.getByTestId('difficulty-exit-streak-minus')); // 2
    expect(getSetting(mockDb, 'difficulty')).toMatchObject({
      badges: [{ mistakes: 3 }, { mistakes: 4 }, { mistakes: 7, maxDays: 2 }],
      exitStreak: 2,
    });

    await fireEvent.press(screen.getByTestId('difficulty-reset'));
    expect(screen.getByTestId('difficulty-1-mistakes-value')).toHaveTextContent('2');
    expect(getSetting(mockDb, 'difficulty').exitStreak).toBe(3);
  });

  it('badges follow the settings (they are derived from history)', async () => {
    const { deck, cards } = deckWith(['word']);
    addMistakes(cards[0].id, 1);
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('difficulty');
    await fireEvent.press(await screen.findByTestId('difficulty-1-mistakes-minus')); // Medium from 1
    await fireEvent.press(screen.getByTestId('tab-decks'));
    await fireEvent.press(await screen.findByTestId(`deck-row-${deck.id}`));
    expect(await screen.findByTestId(`card-row-${cards[0].id}-badge`)).toHaveTextContent('Medium');
  });
});
