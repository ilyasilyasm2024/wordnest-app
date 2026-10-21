import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { reviewLogs } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { getSetting, setSetting } from '@/features/settings/repository';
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

function deckWith(count: number) {
  const deck = makeDeck(mockDb);
  for (let i = 0; i < count; i++) {
    createCard(
      mockDb,
      deck.id,
      { term: `w${i}`, translation: `t${i}` },
      new Date(Date.now() - (count - i) * 1000),
    );
  }
  return deck;
}

describe('Mode picker', () => {
  it('shows every mode on the deck screen, flashcards selected, all enabled with 5 cards', async () => {
    const deck = deckWith(5);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    expect(await screen.findByTestId('mode-option-flashcard')).toBeSelected();
    expect(screen.getByTestId('mode-option-flashcard-reason')).toHaveTextContent(
      'Flip and rate yourself',
    );
    expect(screen.getByTestId('mode-option-choice')).toBeEnabled();
    expect(screen.getByTestId('mode-option-write')).toBeEnabled();
    expect(screen.getByTestId('mode-option-listen')).toBeEnabled();
    expect(screen.getByTestId('mode-option-match')).toBeEnabled();
  });

  it('starts the session in the chosen mode and records it in the review log', async () => {
    const deck = deckWith(2);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId('mode-option-flashcard'));
    expect(getSetting(mockDb, 'lastStudyModes')).toEqual({ [deck.id]: 'flashcard' });

    await fireEvent.press(screen.getByTestId('study-deck'));
    expect(await screen.findByTestId('study-mode-flashcard')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId('rate-easy'));
    expect(mockDb.select().from(reviewLogs).all()[0].mode).toBe('flashcard');
  });

  it('falls back to flashcards when the remembered or requested mode is not usable', async () => {
    const deck = deckWith(2);
    setSetting(mockDb, 'lastStudyModes', { [deck.id]: 'match' }, new Date()); // needs 4 cards
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    expect(await screen.findByTestId('mode-option-flashcard')).toBeSelected();

    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=nonsense` });
    expect(await screen.findByTestId('study-mode-flashcard')).toBeOnTheScreen();
  });

  it('offers the picker on the Review tab for "Study all"', async () => {
    deckWith(3);
    await renderRouter(appRoutes, { initialUrl: '/review' });
    expect(await screen.findByTestId('mode-option-flashcard')).toBeSelected();
    await fireEvent.press(screen.getByTestId('study-all'));
    expect(await screen.findByTestId('study-mode-flashcard')).toBeOnTheScreen();
  });
});
