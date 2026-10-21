import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { reviewLogs } from '@/db/schema';
import { createCard, listCards } from '@/features/cards/repository';
import { getCardTags, listTags, setCardTags } from '@/features/tags/repository';
import { createTestDb, makeDeck } from '@/test-utils';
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

afterEach(() => jest.restoreAllMocks());

const names = (cardId: string) => getCardTags(mockDb, cardId).map((t) => t.name);

describe('Tags in the card editor', () => {
  it('adds tags with Enter and comma, and keeps them for "Save & add another"', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fireEvent.changeText(await screen.findByTestId('card-term-input'), 'run');
    await fireEvent.changeText(screen.getByTestId('card-translation-input'), 'courir');
    await fireEvent.changeText(screen.getByTestId('tag-input'), 'verbs');
    await fireEvent(screen.getByTestId('tag-input'), 'submitEditing');
    await fireEvent.changeText(screen.getByTestId('tag-input'), 'sport,');
    expect(screen.getByTestId('tag-chip-verbs')).toBeOnTheScreen();
    expect(screen.getByTestId('tag-chip-sport')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('card-save-continue'));

    await fireEvent.changeText(screen.getByTestId('card-term-input'), 'eat');
    await fireEvent.changeText(screen.getByTestId('card-translation-input'), 'manger');
    expect(screen.getByTestId('tag-chip-verbs')).toBeOnTheScreen(); // kept
    await fireEvent.press(screen.getByTestId('tag-chip-sport')); // remove
    await fireEvent.press(screen.getByTestId('card-save'));

    await waitFor(() => expect(listCards(mockDb, deck.id)).toHaveLength(2));
    const [eat, run] = listCards(mockDb, deck.id);
    expect(names(run.id)).toEqual(['sport', 'verbs']);
    expect(names(eat.id)).toEqual(['verbs']);
  });

  it('suggests existing tags while typing and reuses their spelling', async () => {
    const deck = makeDeck(mockDb);
    const other = createCard(mockDb, deck.id, { term: 'x', translation: 'x' }, new Date());
    setCardTags(mockDb, other.id, ['Food'], new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fireEvent.changeText(await screen.findByTestId('tag-input'), 'fo');
    await fireEvent.press(screen.getByTestId('tag-suggestion-Food'));
    expect(screen.getByTestId('tag-chip-Food')).toBeOnTheScreen();
    expect(screen.queryByTestId('tag-suggestion-Food')).toBeNull();
  });

  it('shows tags on the card rows and loads them when editing', async () => {
    const deck = makeDeck(mockDb);
    const card = createCard(mockDb, deck.id, { term: 'run', translation: 'courir' }, new Date());
    setCardTags(mockDb, card.id, ['verbs', 'sport'], new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    expect(await screen.findByTestId(`card-row-${card.id}-tags`)).toHaveTextContent(
      '#sport  #verbs',
    );
    await fireEvent.press(screen.getByTestId(`card-row-${card.id}`));
    expect(await screen.findByTestId('tag-chip-verbs')).toBeOnTheScreen();
  });
});

describe('Studying one tag', () => {
  it('filters the count and the session to the chosen tag', async () => {
    const deck = makeDeck(mockDb);
    const run = createCard(
      mockDb,
      deck.id,
      { term: 'run', translation: 'courir' },
      new Date(Date.now() - 2000),
    );
    createCard(
      mockDb,
      deck.id,
      { term: 'table', translation: 'table' },
      new Date(Date.now() - 1000),
    );
    setCardTags(mockDb, run.id, ['verbs'], new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    expect(await screen.findByTestId('study-count')).toHaveTextContent('2 cards to study');
    await fireEvent.press(screen.getByTestId('study-tag-verbs'));
    expect(screen.getByTestId('study-count')).toHaveTextContent('1 card to study');

    await fireEvent.press(screen.getByTestId('study-deck'));
    expect(await screen.findByTestId('card-front-term')).toHaveTextContent('run');
    await fireEvent.press(screen.getByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId('rate-easy'));
    expect(await screen.findByTestId('study-summary')).toBeOnTheScreen();
    expect(
      mockDb
        .select()
        .from(reviewLogs)
        .all()
        .map((l) => l.cardId),
    ).toEqual([run.id]);
  });

  it('hides the filter when the deck has no tags', async () => {
    const deck = makeDeck(mockDb);
    createCard(mockDb, deck.id, { term: 'a', translation: 'a' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await screen.findByTestId('study-deck');
    expect(screen.queryByTestId('study-tag-all')).toBeNull();
  });
});

describe('Manage tags screen', () => {
  it('opens from Settings, renames (refusing duplicates) and deletes a tag', async () => {
    const deck = makeDeck(mockDb);
    const card = createCard(mockDb, deck.id, { term: 'run', translation: 'courir' }, new Date());
    setCardTags(mockDb, card.id, ['verbs', 'food'], new Date());
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('tools');
    await fireEvent.press(await screen.findByTestId('open-tags'));
    expect(await screen.findByTestId('tag-count-verbs')).toHaveTextContent('1 word');

    await fireEvent.press(screen.getByTestId('tag-edit-verbs'));
    await fireEvent.changeText(screen.getByTestId('tag-name-input-verbs'), 'FOOD');
    await fireEvent.press(screen.getByTestId('tag-save-verbs'));
    expect(screen.getByText('A tag with this name already exists.')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('tag-name-input-verbs'), 'actions');
    await fireEvent.press(screen.getByTestId('tag-save-verbs'));
    expect(await screen.findByTestId('tag-row-actions')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('tag-edit-food'));
    await fireEvent.press(screen.getByTestId('tag-delete-food'));
    await waitFor(() => expect(listTags(mockDb).map((t) => t.name)).toEqual(['actions']));
    expect(names(card.id)).toEqual(['actions']);
  });

  it('shows an empty state when there are no tags', async () => {
    await renderRouter(appRoutes, { initialUrl: '/tags' });
    expect(await screen.findByTestId('tags-empty')).toBeOnTheScreen();
  });
});
