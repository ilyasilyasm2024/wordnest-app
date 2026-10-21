import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { listCards } from '@/features/cards/repository';
import { listDecks } from '@/features/decks/repository';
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

afterEach(() => {
  jest.restoreAllMocks();
});

async function fillCard(term: string, translation: string) {
  await fireEvent.changeText(await screen.findByTestId('card-term-input'), term);
  await fireEvent.changeText(screen.getByTestId('card-translation-input'), translation);
}

describe('Cards', () => {
  it('opens a deck from the list and shows its empty state', async () => {
    const deck = makeDeck(mockDb, { name: 'English – Basics' });
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId(`deck-row-${deck.id}`));
    expect(await screen.findByTestId('deck-title')).toHaveTextContent('English – Basics');
    expect(screen.getByTestId('cards-empty')).toBeOnTheScreen();
  });

  it('labels the fields with the deck languages', async () => {
    const deck = makeDeck(mockDb, { sourceLang: 'fr', targetLang: 'ar' });
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    expect(await screen.findByText('Word (French)')).toBeOnTheScreen();
    expect(screen.getByText('Translation (Arabic)')).toBeOnTheScreen();
  });

  it('adds a card and shows it in the deck with the updated count', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId('cards-empty-action'));
    await fillCard('apple', 'تفاحة');
    await fireEvent.press(screen.getByTestId('card-save'));

    expect(await screen.findByText('apple')).toBeOnTheScreen();
    expect(screen.getByText('تفاحة')).toBeOnTheScreen();
    expect(screen.getByText(/1 card$/)).toBeOnTheScreen();
  });

  it('adds several cards quickly with "Save & add another"', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });

    for (const [term, translation] of [
      ['one', 'واحد'],
      ['two', 'اثنان'],
      ['three', 'ثلاثة'],
    ]) {
      await fillCard(term, translation);
      await fireEvent.press(screen.getByTestId('card-save-continue'));
      expect(screen.getByTestId('card-added-message')).toHaveTextContent(`“${term}” added`);
      expect(screen.getByTestId('card-term-input')).toHaveDisplayValue('');
      expect(screen.getByTestId('card-translation-input')).toHaveDisplayValue('');
    }

    expect(screen.getByTestId('screen-card-new')).toBeOnTheScreen();
    expect(listCards(mockDb, deck.id).map((c) => c.term)).toEqual(['three', 'two', 'one']);
    expect(listDecks(mockDb)[0].cardCount).toBe(3);
  });

  it('shows required-field errors and saves nothing', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fireEvent.press(await screen.findByTestId('card-save-continue'));
    expect(screen.getByTestId('card-term-input-error')).toHaveTextContent('Please enter the word');
    expect(screen.getByTestId('card-translation-input-error')).toHaveTextContent(
      'Please enter the translation',
    );
    expect(listCards(mockDb, deck.id)).toEqual([]);
  });

  it('warns (without blocking) when the word is already in the deck', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fillCard('Apple', 'تفاحة');
    await fireEvent.press(screen.getByTestId('card-save-continue'));

    await fireEvent.changeText(screen.getByTestId('card-term-input'), ' apple ');
    expect(screen.getByTestId('card-term-input-warning')).toHaveTextContent(
      'This word is already in this deck.',
    );
    await fireEvent.changeText(screen.getByTestId('card-translation-input'), 'تفاحة');
    await fireEvent.press(screen.getByTestId('card-save-continue'));
    expect(listCards(mockDb, deck.id)).toHaveLength(2);
  });

  it('edits a card', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fillCard('aple', 'تفاحة');
    await fireEvent.press(screen.getByTestId('card-save'));

    const card = listCards(mockDb, deck.id)[0];
    await fireEvent.press(await screen.findByTestId(`card-row-${card.id}`));
    const term = await screen.findByTestId('card-term-input');
    expect(term).toHaveDisplayValue('aple');
    expect(screen.queryByTestId('card-term-input-warning')).toBeNull(); // not its own duplicate
    await fireEvent.changeText(term, 'apple');
    await fireEvent.press(screen.getByTestId('card-save'));

    expect(await screen.findByText('apple')).toBeOnTheScreen();
    expect(listCards(mockDb, deck.id)[0].term).toBe('apple');
  });

  it('opens a just-added card for editing without leaving the deck (user bug report)', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId(`deck-row-${deck.id}`));
    await fireEvent.press(await screen.findByTestId('cards-empty-action'));
    await fillCard('aple', 'تفاحة');
    await fireEvent.press(screen.getByTestId('card-save'));

    const card = listCards(mockDb, deck.id)[0];
    await fireEvent.press(await screen.findByTestId(`card-row-${card.id}`));
    expect(await screen.findByTestId('screen-card-edit')).toBeOnTheScreen();
    expect(screen.getByTestId('card-term-input')).toHaveDisplayValue('aple');

    await fireEvent.changeText(screen.getByTestId('card-term-input'), 'apple');
    await fireEvent.press(screen.getByTestId('card-save'));
    expect(await screen.findByText('apple')).toBeOnTheScreen();
    expect(listCards(mockDb, deck.id)[0].term).toBe('apple');
  });

  it('opens a card added with "Save & add another" right after closing the form', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId(`deck-row-${deck.id}`));
    await fireEvent.press(await screen.findByTestId('cards-empty-action'));
    await fillCard('one', '1');
    await fireEvent.press(screen.getByTestId('card-save-continue'));
    await fillCard('two', '2');
    await fireEvent.press(screen.getByTestId('card-save'));

    for (const card of listCards(mockDb, deck.id)) {
      await fireEvent.press(await screen.findByTestId(`card-row-${card.id}`));
      expect(await screen.findByTestId('card-term-input')).toHaveDisplayValue(card.term);
      await fireEvent.press(screen.getByTestId('card-save'));
      await screen.findByTestId('screen-deck');
    }
  });

  it('deletes a card after confirmation', async () => {
    const deck = makeDeck(mockDb);
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.style === 'destructive')?.onPress?.();
    });
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fillCard('apple', 'تفاحة');
    await fireEvent.press(screen.getByTestId('card-save'));
    const card = listCards(mockDb, deck.id)[0];

    await fireEvent.press(await screen.findByTestId(`card-row-${card.id}`));
    await fireEvent.press(await screen.findByTestId('card-delete'));

    expect(Alert.alert).toHaveBeenCalledWith(
      'Delete this card?',
      '“apple” will be deleted.',
      expect.any(Array),
    );
    expect(await screen.findByTestId('cards-empty')).toBeOnTheScreen();
    expect(listCards(mockDb, deck.id)).toEqual([]);
  });

  it('updates the card count on the decks list', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId(`deck-row-${deck.id}`));
    await fireEvent.press(await screen.findByTestId('cards-empty-action'));
    await fillCard('apple', 'تفاحة');
    await fireEvent.press(screen.getByTestId('card-save-continue'));
    await fillCard('pear', 'إجاصة');
    await fireEvent.press(screen.getByTestId('card-save'));

    expect(await screen.findByText(/2 cards$/)).toBeOnTheScreen();
    expect(listDecks(mockDb)[0].cardCount).toBe(2);
  });

  it('returns to the decks list after deleting a deck from its screen', async () => {
    const deck = makeDeck(mockDb, { name: 'Doomed' });
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.style === 'destructive')?.onPress?.();
    });
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId(`deck-row-${deck.id}`));
    await fireEvent.press(await screen.findByTestId('edit-deck'));
    await fireEvent.press(await screen.findByTestId('deck-delete'));

    expect(await screen.findByTestId('decks-empty')).toBeOnTheScreen();
    await waitFor(() => expect(listDecks(mockDb)).toEqual([]));
  });

  it('shows "not found" for a card of another deck', async () => {
    const deck = makeDeck(mockDb);
    const other = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: `/deck/${other.id}/card/new` });
    await fillCard('apple', 'x');
    await fireEvent.press(screen.getByTestId('card-save'));
    const card = listCards(mockDb, other.id)[0];

    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/${card.id}` });
    expect(await screen.findByText('This card no longer exists.')).toBeOnTheScreen();
  });
});
