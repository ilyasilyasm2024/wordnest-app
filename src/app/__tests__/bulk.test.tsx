import { eq } from 'drizzle-orm';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { cardProgress } from '@/db/schema';
import { createCard, listCards } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { getCardTags } from '@/features/tags/repository';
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

beforeEach(() => {
  mockDb = createTestDb();
});

afterEach(() => jest.restoreAllMocks());

function seed() {
  const deck = createDeck(mockDb, { name: 'Main', sourceLang: 'en', targetLang: 'fr' }, new Date());
  const other = createDeck(
    mockDb,
    { name: 'Other', sourceLang: 'en', targetLang: 'fr' },
    new Date(),
  );
  const cards = ['a', 'b', 'c'].map((term, i) =>
    createCard(
      mockDb,
      deck.id,
      { term, translation: `${term}-t` },
      new Date(Date.now() - (3 - i) * 1000),
    ),
  );
  return { deck, other, cards };
}

async function select(...cardIds: string[]) {
  await fireEvent(await screen.findByTestId(`card-row-${cardIds[0]}`), 'longPress');
  for (const id of cardIds.slice(1)) await fireEvent.press(screen.getByTestId(`card-row-${id}`));
}

describe('Bulk actions', () => {
  it('long-press starts selection; taps toggle; select all; cancel leaves the mode', async () => {
    const { deck, cards } = seed();
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await select(cards[0].id);
    expect(screen.getByTestId('bulk-count')).toHaveTextContent('1 selected');
    expect(screen.queryByTestId('add-card')).toBeNull();
    await fireEvent.press(screen.getByTestId(`card-row-${cards[1].id}`));
    expect(screen.getByTestId('bulk-count')).toHaveTextContent('2 selected');
    await fireEvent.press(screen.getByTestId(`card-row-${cards[1].id}`));
    expect(screen.getByTestId('bulk-count')).toHaveTextContent('1 selected');
    await fireEvent.press(screen.getByTestId('bulk-select-all'));
    expect(screen.getByTestId('bulk-count')).toHaveTextContent('3 selected');
    await fireEvent.press(screen.getByTestId('bulk-cancel'));
    expect(screen.queryByTestId('bulk-bar')).toBeNull();
    expect(screen.getByTestId('add-card')).toBeOnTheScreen();
  });

  it('moves selected words to another deck', async () => {
    const { deck, other, cards } = seed();
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await select(cards[0].id, cards[1].id);
    await fireEvent.press(screen.getByTestId('bulk-move'));
    await fireEvent.press(screen.getByTestId(`bulk-move-to-${other.id}`));
    expect(await screen.findByTestId('snackbar')).toHaveTextContent(/2 words moved/);
    expect(listCards(mockDb, deck.id).map((c) => c.term)).toEqual(['c']);
    expect(listCards(mockDb, other.id)).toHaveLength(2);
  });

  it('tags selected words', async () => {
    const { deck, cards } = seed();
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await select(cards[0].id, cards[2].id);
    await fireEvent.press(screen.getByTestId('bulk-tag'));
    await fireEvent.changeText(screen.getByTestId('bulk-tag-input'), 'review me');
    await fireEvent.press(screen.getByTestId('bulk-tag-apply'));
    expect(await screen.findByTestId('snackbar')).toHaveTextContent(/Tag added to 2 words/);
    expect(getCardTags(mockDb, cards[0].id).map((t) => t.name)).toEqual(['review me']);
    expect(getCardTags(mockDb, cards[1].id)).toEqual([]);
  });

  it('resets progress after confirmation', async () => {
    const { deck, cards } = seed();
    mockDb
      .update(cardProgress)
      .set({ state: 'review', intervalDays: 30 })
      .where(eq(cardProgress.cardId, cards[0].id))
      .run();
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await select(cards[0].id);
    await fireEvent.press(screen.getByTestId('bulk-reset'));
    expect(Alert.alert).toHaveBeenCalledWith(
      'Reset progress?',
      expect.stringContaining('1 word'),
      expect.any(Array),
    );
    const row = mockDb
      .select()
      .from(cardProgress)
      .where(eq(cardProgress.cardId, cards[0].id))
      .get();
    expect(row).toMatchObject({ state: 'new', intervalDays: 0 });
  });

  it('deletes with Undo, and the snackbar disappears after a few seconds', async () => {
    const { deck, cards } = seed();
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await select(cards[0].id, cards[1].id);
    await fireEvent.press(screen.getByTestId('bulk-delete'));
    expect(await screen.findByTestId('snackbar')).toHaveTextContent(/2 words deleted/);
    expect(listCards(mockDb, deck.id)).toHaveLength(1);

    await fireEvent.press(screen.getByTestId('snackbar-action'));
    await waitFor(() => expect(listCards(mockDb, deck.id)).toHaveLength(3));
    expect(screen.queryByTestId('snackbar')).toBeNull();

    await select(cards[2].id);
    await fireEvent.press(screen.getByTestId('bulk-delete'));
    expect(await screen.findByTestId('snackbar')).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.queryByTestId('snackbar')).toBeNull();
    expect(listCards(mockDb, deck.id)).toHaveLength(2);
  });

  it('says when there is no other deck to move to', async () => {
    const deck = createDeck(
      mockDb,
      { name: 'Only', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    const card = createCard(mockDb, deck.id, { term: 'x', translation: 'y' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await select(card.id);
    await fireEvent.press(screen.getByTestId('bulk-move'));
    expect(screen.getByTestId('bulk-no-deck')).toHaveTextContent('Create another deck first.');
  });
});
