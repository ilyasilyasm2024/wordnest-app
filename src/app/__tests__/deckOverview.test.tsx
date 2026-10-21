import { eq } from 'drizzle-orm';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { cardProgress } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { getNextDueByDeck, getStudyQueue } from '@/features/study/repository';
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

const HOUR = 3_600_000;

beforeEach(() => {
  mockDb = createTestDb();
});

/** A deck with `due` words due now, `later` words due in 3 h and `fresh` new words. */
function deck(name: string, { due = 0, later = 0, fresh = 0 }) {
  const d = createDeck(mockDb, { name, sourceLang: 'en', targetLang: 'fr' }, new Date());
  const make = (count: number, prefix: string, dueAt?: Date) => {
    for (let i = 0; i < count; i += 1) {
      const card = createCard(
        mockDb,
        d.id,
        { term: `${prefix}${i}`, translation: 't' },
        new Date(Date.now() - 10_000 + i),
      );
      if (dueAt) {
        mockDb
          .update(cardProgress)
          .set({ state: 'review', intervalDays: 1, repetitions: 1, dueAt })
          .where(eq(cardProgress.cardId, card.id))
          .run();
      }
    }
  };
  make(due, 'due', new Date(Date.now() - HOUR));
  make(later, 'later', new Date(Date.now() + 3 * HOUR));
  make(fresh, 'new');
  return d;
}

describe('Deck overview', () => {
  it('queries: next review per deck, and studying only reviews or only new words', () => {
    const a = deck('A', { due: 2, later: 1, fresh: 3 });
    const now = new Date();
    expect(Math.round((getNextDueByDeck(mockDb, now)[a.id].getTime() - now.getTime()) / HOUR)).toBe(
      3,
    );
    expect(getStudyQueue(mockDb, { deckId: a.id, only: 'due' }, now).every((i) => !i.isNew)).toBe(
      true,
    );
    expect(getStudyQueue(mockDb, { deckId: a.id, only: 'due' }, now)).toHaveLength(2);
    expect(getStudyQueue(mockDb, { deckId: a.id, only: 'new' }, now)).toHaveLength(3);
    expect(getStudyQueue(mockDb, { deckId: a.id }, now)).toHaveLength(5);
  });

  it('Decks tab: red badge with the words to review, or the time until the next review', async () => {
    const busy = deck('Busy', { due: 4, later: 1 });
    const calm = deck('Calm', { later: 2 });
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId(`deck-row-${busy.id}-due`)).toHaveTextContent('4');
    expect(screen.queryByTestId(`deck-row-${busy.id}-next`)).toBeNull();
    expect(screen.queryByTestId(`deck-row-${calm.id}-due`)).toBeNull();
    expect(screen.getByTestId(`deck-row-${calm.id}-next`)).toHaveTextContent(
      /^Next review in (2|3)h$/,
    );
  });

  it('long press: review only the due words, with the chosen method', async () => {
    const d = deck('Mixed', { due: 2, fresh: 3 });
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent(await screen.findByTestId(`deck-row-${d.id}`), 'longPress');
    expect(await screen.findByTestId('deck-actions')).toBeOnTheScreen();
    expect(screen.getByTestId('deck-actions-review')).toHaveTextContent(/Review 2 words/);
    expect(screen.getByTestId('deck-actions-learn')).toHaveTextContent(/Learn 3 new words/);
    await fireEvent.press(screen.getByTestId('deck-actions-review'));
    expect(await screen.findByTestId('screen-study')).toBeOnTheScreen();
    expect(screen.getByTestId('remaining-review')).toHaveTextContent('2 to review');
    expect(screen.getByTestId('remaining-new')).toHaveTextContent('0 new');
  });

  it('long press: learn only new words', async () => {
    const d = deck('Mixed', { due: 2, fresh: 3 });
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent(await screen.findByTestId(`deck-row-${d.id}`), 'longPress');
    await fireEvent.press(await screen.findByTestId('deck-actions-learn'));
    expect(await screen.findByTestId('remaining-new')).toHaveTextContent('3 new');
    expect(screen.getByTestId('remaining-review')).toHaveTextContent('0 to review');
  });

  it('long press: practise all the words of the deck, friendly (schedule unchanged, no time labels)', async () => {
    const d = deck('Mixed', { later: 25, fresh: 2 });
    const before = mockDb.select().from(cardProgress).all();
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent(await screen.findByTestId(`deck-row-${d.id}`), 'longPress');
    expect(await screen.findByTestId('deck-actions-practice')).toHaveTextContent(
      /Practice all 27 words/,
    );
    await fireEvent.press(screen.getByTestId('deck-actions-practice'));
    expect(await screen.findByTestId('practice-badge')).toBeOnTheScreen();
    // All 27 words, not just the usual 20 of a practice.
    expect(screen.getByTestId('remaining-review')).toHaveTextContent('25 to review');
    expect(screen.getByTestId('remaining-new')).toHaveTextContent('2 new');
    await fireEvent.press(await screen.findByTestId('show-answer'));
    expect(screen.queryByTestId('rate-good-interval')).toBeNull();
    await fireEvent.press(screen.getByTestId('rate-good'));
    expect(mockDb.select().from(cardProgress).all()).toEqual(before);
  });

  it('Review tab lists the decks to review with their counts; tapping one studies it', async () => {
    const a = deck('A', { due: 1 });
    const b = deck('B', { due: 5, fresh: 2 });
    deck('C', { later: 1 });
    await renderRouter(appRoutes, { initialUrl: '/review' });
    await screen.findByTestId('review-decks');
    const rows = screen
      .getAllByTestId(/^review-deck-/)
      .map((node) => node.props.testID as string)
      .filter((id) => !/-(due|new)$/.test(id));
    expect(rows).toEqual([`review-deck-${b.id}`, `review-deck-${a.id}`]);
    expect(screen.getByTestId(`review-deck-${b.id}-due`)).toHaveTextContent('5');
    expect(screen.getByTestId(`review-deck-${b.id}-new`)).toHaveTextContent('2 new');
    await fireEvent.press(screen.getByTestId(`review-deck-${a.id}`));
    expect(await screen.findByTestId('remaining-review')).toHaveTextContent('1 to review');
  });
});
