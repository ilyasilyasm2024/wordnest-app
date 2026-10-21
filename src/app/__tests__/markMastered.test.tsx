import { eq } from 'drizzle-orm';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { cardProgress, reviewLogs } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { createDeck, updateDeck } from '@/features/decks/repository';
import { setSetting } from '@/features/settings/repository';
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

const DAY = 86_400_000;

beforeEach(() => {
  mockDb = createTestDb();
});
afterEach(() => jest.restoreAllMocks());

/** Answers "Mark as mastered" in the menu, then confirms (or cancels) in the second dialog. */
function answerDialogs(confirm: boolean) {
  return jest.spyOn(Alert, 'alert').mockImplementation((title, _message, buttons) => {
    const wanted = String(title).startsWith('Mark')
      ? confirm
        ? 'Mark as mastered'
        : 'Cancel'
      : 'Mark as mastered';
    buttons?.find((b) => b.text === wanted)?.onPress?.();
  });
}

function setup(both = false) {
  setSetting(
    mockDb,
    'memorization',
    { method: 'leitner', leitnerDays: [1, 2, 4, 7, 14, 30, 60], leitnerUnit: 'days' },
    new Date(),
  );
  const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
  const apple = createCard(
    mockDb,
    deck.id,
    { term: 'apple', translation: 'pomme' },
    new Date(Date.now() - 2000),
  );
  const pear = createCard(
    mockDb,
    deck.id,
    { term: 'pear', translation: 'poire' },
    new Date(Date.now() - 1000),
  );
  if (both)
    updateDeck(
      mockDb,
      deck.id,
      { name: 'D', sourceLang: 'en', targetLang: 'fr', studyDirection: 'both' },
      new Date(),
    );
  return { deck, apple, pear };
}
const rows = (cardId: string) =>
  mockDb.select().from(cardProgress).where(eq(cardProgress.cardId, cardId)).all();

describe('Mark as mastered', () => {
  it('⋮ → Mark as mastered → confirm: every direction goes to box 7 and the word leaves the session', async () => {
    const { deck, apple } = setup(true);
    const alert = answerDialogs(true);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    expect(await screen.findByTestId('card-front-term')).toHaveTextContent('apple');
    await fireEvent.press(screen.getByTestId('study-more'));
    expect(alert).toHaveBeenCalledWith(
      'Mark “apple” as mastered?',
      expect.stringContaining('2mo'),
      expect.any(Array),
    );

    for (const row of rows(apple.id)) {
      expect(row).toMatchObject({ state: 'review', repetitions: 7, intervalDays: 60 });
      expect(Math.round((row.dueAt.getTime() - Date.now()) / DAY)).toBe(60);
    }
    expect(rows(apple.id)).toHaveLength(2);
    expect(mockDb.select().from(reviewLogs).all()).toEqual([]);
    expect(await screen.findByTestId('card-front-term')).not.toHaveTextContent('apple');
  });

  it('cancelling the confirmation changes nothing', async () => {
    const { deck, apple } = setup();
    answerDialogs(false);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('study-more'));
    expect(rows(apple.id)[0]).toMatchObject({ state: 'new', repetitions: 0 });
    expect(screen.getByTestId('card-front-term')).toHaveTextContent('apple');
  });

  it('also works in a friendly practice', async () => {
    const { deck, apple, pear } = setup();
    mockDb
      .update(cardProgress)
      .set({ state: 'review', repetitions: 2, intervalDays: 2, dueAt: new Date(Date.now() + DAY) })
      .run();
    answerDialogs(true);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&practice=1&all=1` });
    await screen.findByTestId('practice-badge');
    const first = String((await screen.findByTestId('card-front-term')).props.children);
    await fireEvent.press(screen.getByTestId('study-more'));
    const marked = first === 'apple' ? apple : pear;
    expect(rows(marked.id)[0]).toMatchObject({ repetitions: 7, intervalDays: 60 });
  });
});
