import { eq } from 'drizzle-orm';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { cardProgress, reviewLogs } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { getSetting, setSetting } from '@/features/settings/repository';
import { createTestDb, makeReviewLog } from '@/test-utils';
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

const DAY = 86_400_000;

beforeEach(() => {
  mockDb = createTestDb();
});

function deckWith(terms: string[]) {
  const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
  const cards = terms.map((term, i) =>
    createCard(
      mockDb,
      deck.id,
      { term, translation: `${term}-t` },
      new Date(Date.now() - (9 - i) * 1000),
    ),
  );
  return { deck, cards };
}
const progressOf = (cardId: string) =>
  mockDb.select().from(cardProgress).where(eq(cardProgress.cardId, cardId)).get()!;

describe('Memorization method', () => {
  it('Settings: choose Leitner and set each box’s days (always increasing)', async () => {
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('memorization');
    expect(screen.getByTestId('method-sm2')).toBeSelected();
    await fireEvent.press(screen.getByTestId('method-leitner'));
    expect(screen.getByTestId('leitner-box-1-value')).toHaveTextContent('1');
    expect(screen.getByTestId('leitner-box-2-minus')).toBeDisabled(); // can't go down to box 1's 1 day
    await fireEvent.press(screen.getByTestId('leitner-box-2-plus'));
    expect(getSetting(mockDb, 'memorization')).toEqual({
      method: 'leitner',
      leitnerDays: [1, 3, 4, 7, 14, 30, 60],
      leitnerUnit: 'days',
    });
    expect(screen.getByTestId('section-memorization-summary')).toHaveTextContent(
      'Leitner · 1 · 3 · 4 · 7 · 14 · 30 · 60 days',
    );
  });

  it('box intervals can be in hours (to try the method quickly)', async () => {
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('memorization');
    await fireEvent.press(screen.getByTestId('method-leitner'));
    await fireEvent.press(screen.getByTestId('leitner-unit-hours'));
    expect(getSetting(mockDb, 'memorization').leitnerUnit).toBe('hours');
    expect(screen.getByTestId('leitner-unit-note')).toBeOnTheScreen();
    expect(screen.getByText('Box 3 · every 4 hours')).toBeOnTheScreen();
    expect(screen.getByTestId('section-memorization-summary')).toHaveTextContent(
      'Leitner · 1 · 2 · 4 · 7 · 14 · 30 · 60 h',
    );
  });

  it('Leitner round: progress bar, each word once, forgotten words offered again without a second demotion', async () => {
    setSetting(
      mockDb,
      'memorization',
      { method: 'leitner', leitnerDays: [1, 2, 4, 7, 14, 30, 60], leitnerUnit: 'days' },
      new Date(),
    );
    const { deck, cards } = deckWith(['apple', 'pear']);
    // Both words are in box 3 and due now.
    mockDb
      .update(cardProgress)
      .set({ state: 'review', repetitions: 3, intervalDays: 4, dueAt: new Date(Date.now() - 1000) })
      .run();
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    expect(await screen.findByTestId('study-progress')).toHaveProp('accessibilityValue', {
      min: 0,
      max: 100,
      now: 0,
    });

    await fireEvent.press(screen.getByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId('rate-again')); // first word forgotten → box 2
    expect(screen.getByTestId('study-progress')).toHaveProp('accessibilityValue', {
      min: 0,
      max: 100,
      now: 50,
    });
    await fireEvent.press(await screen.findByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId('rate-good')); // second word → box 4

    // Round done: no repeats, the forgotten word is offered again.
    expect(await screen.findByTestId('summary-round-done')).toBeOnTheScreen();
    expect(screen.getByTestId('study-retry')).toHaveTextContent(
      /Review the 1 forgotten word again/,
    );
    const boxes = () => cards.map((card) => progressOf(card.id).repetitions).sort();
    expect(boxes()).toEqual([2, 4]);

    // Forgotten again in the retry round: not sent back a second time.
    await fireEvent.press(screen.getByTestId('study-retry'));
    await fireEvent.press(await screen.findByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId('rate-again'));
    expect(await screen.findByTestId('summary-round-done')).toBeOnTheScreen();
    expect(boxes()).toEqual([2, 4]);
  });

  it('difficulty badges do not shorten Leitner box intervals', async () => {
    setSetting(
      mockDb,
      'memorization',
      { method: 'leitner', leitnerDays: [1, 2, 4, 7, 14, 30, 60], leitnerUnit: 'days' },
      new Date(),
    );
    const { deck, cards } = deckWith(['apple']);
    mockDb
      .update(cardProgress)
      .set({
        state: 'review',
        repetitions: 5,
        intervalDays: 14,
        dueAt: new Date(Date.now() - 1000),
      })
      .run();
    // Many past mistakes: the word has a "very difficult" badge (review within a few days).
    for (let i = 0; i < 8; i += 1) {
      makeReviewLog(mockDb, {
        cardId: cards[0].id,
        rating: 'again',
        reviewedAt: new Date(Date.now() - (i + 1) * DAY),
      });
    }
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId('rate-good'));
    const progress = progressOf(cards[0].id);
    expect(progress).toMatchObject({ repetitions: 6, intervalDays: 30 });
    expect(Math.round((progress.dueAt.getTime() - Date.now()) / DAY)).toBe(30);
  });

  it('with hours, the word comes back after its box’s hours', async () => {
    setSetting(
      mockDb,
      'memorization',
      { method: 'leitner', leitnerDays: [1, 2, 4, 7, 14, 30, 60], leitnerUnit: 'hours' },
      new Date(),
    );
    const { deck, cards } = deckWith(['apple']);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('show-answer'));
    expect(screen.getByTestId('rate-good-interval')).toHaveTextContent('1h');
    await fireEvent.press(screen.getByTestId('rate-good'));
    const progress = progressOf(cards[0].id);
    expect(Math.round((progress.dueAt.getTime() - Date.now()) / 3_600_000)).toBe(1);
    expect(progress.repetitions).toBe(1);
  });

  it('Leitner study: two answers with box intervals; right moves the word to the next box', async () => {
    setSetting(
      mockDb,
      'memorization',
      { method: 'leitner', leitnerDays: [1, 2, 4, 7, 14, 30, 60] },
      new Date(),
    );
    const { deck, cards } = deckWith(['apple']);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('show-answer'));
    expect(screen.queryByTestId('rate-hard')).toBeNull();
    expect(screen.queryByTestId('rate-easy')).toBeNull();
    expect(screen.getByTestId('rate-good-interval')).toHaveTextContent('1d');
    await fireEvent.press(screen.getByTestId('rate-good'));
    const progress = progressOf(cards[0].id);
    expect(progress).toMatchObject({ state: 'review', repetitions: 1, intervalDays: 1 });
    expect(Math.round((progress.dueAt.getTime() - Date.now()) / DAY)).toBe(1);
  });
});

describe('Practice anyway', () => {
  it('when nothing is due, practising reviews words without changing their schedule', async () => {
    const { deck, cards } = deckWith(['apple', 'pear']);
    const later = new Date(Date.now() + 10 * DAY);
    mockDb
      .update(cardProgress)
      .set({ state: 'review', intervalDays: 10, repetitions: 3, dueAt: later })
      .run();
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    expect(await screen.findByTestId('study-count')).toHaveTextContent(/Nothing to study/i);
    await fireEvent.press(screen.getByTestId('practice-deck'));

    expect(await screen.findByTestId('practice-badge')).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId('rate-good'));
    await fireEvent.press(await screen.findByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId('rate-again'));

    for (const card of cards) {
      expect(progressOf(card.id)).toMatchObject({ intervalDays: 10, repetitions: 3, dueAt: later });
    }
    expect(mockDb.select().from(reviewLogs).all()).toEqual([]);
  });

  it('the empty study screen offers to practise', async () => {
    const { deck } = deckWith(['apple']);
    mockDb
      .update(cardProgress)
      .set({ state: 'review', dueAt: new Date(Date.now() + DAY) })
      .run();
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('study-practice'));
    expect(await screen.findByTestId('practice-badge')).toBeOnTheScreen();
    expect(await screen.findByTestId('show-answer')).toBeOnTheScreen();
  });
});
