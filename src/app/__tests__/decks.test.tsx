import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { listDecks } from '@/features/decks/repository';
import { createTestDb, makeCard, makeDeck } from '@/test-utils';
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

async function createDeckThroughUi(name: string) {
  await fireEvent.press(await screen.findByTestId('add-deck'));
  await fireEvent.changeText(await screen.findByTestId('deck-name-input'), name);
  await fireEvent.press(screen.getByTestId('deck-save'));
  await screen.findByTestId('screen-decks');
}

describe('Decks', () => {
  it('shows an empty state on first launch', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId('decks-empty')).toBeOnTheScreen();
  });

  it('creates a deck from the empty state and lists it with 0 cards', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('decks-empty-action'));
    await fireEvent.changeText(await screen.findByTestId('deck-name-input'), 'English – Basics');
    await fireEvent.press(screen.getByTestId('deck-save'));

    expect(await screen.findByText('English – Basics')).toBeOnTheScreen();
    expect(screen.getByText('English → Arabic')).toBeOnTheScreen();
    expect(screen.getByText('0 cards')).toBeOnTheScreen();
    expect(listDecks(mockDb)).toHaveLength(1);
  });

  it('creates a deck from the header "+" button with chosen languages and color', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('add-deck'));
    await fireEvent.changeText(await screen.findByTestId('deck-name-input'), 'Voyage');
    await fireEvent.press(screen.getByTestId('source-lang-fr'));
    await fireEvent.press(screen.getByTestId('target-lang-es'));
    await fireEvent.press(screen.getByTestId('deck-color-4'));
    await fireEvent.press(screen.getByTestId('deck-save'));

    expect(await screen.findByText('French → Spanish')).toBeOnTheScreen();
    expect(listDecks(mockDb)[0]).toMatchObject({
      name: 'Voyage',
      sourceLang: 'fr',
      targetLang: 'es',
      color: '4',
    });
  });

  it('below the decks, a labelled "Add new deck" button creates another deck', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    await createDeckThroughUi('First');
    const button = await screen.findByTestId('add-deck-footer');
    expect(button).toHaveTextContent(/Add new deck/);
    await fireEvent.press(button);
    await fireEvent.changeText(await screen.findByTestId('deck-name-input'), 'Second');
    await fireEvent.press(screen.getByTestId('deck-save'));
    expect(await screen.findByText('Second')).toBeOnTheScreen();
    expect(listDecks(mockDb)).toHaveLength(2);
  });

  it('does not save and shows errors for an empty name or identical languages', async () => {
    await renderRouter(appRoutes, { initialUrl: '/deck/new' });
    await fireEvent.press(await screen.findByTestId('target-lang-en'));
    await fireEvent.press(screen.getByTestId('deck-save'));

    expect(screen.getByTestId('deck-name-input-error')).toHaveTextContent('Please enter a name');
    expect(screen.getByTestId('deck-lang-error')).toHaveTextContent(
      'Choose two different languages',
    );
    expect(listDecks(mockDb)).toEqual([]);

    // Errors clear live once fixed.
    await fireEvent.changeText(screen.getByTestId('deck-name-input'), 'Fixed');
    expect(screen.queryByTestId('deck-name-input-error')).toBeNull();
  });

  it('shows the live card count with plurals', async () => {
    const deck = makeDeck(mockDb, { name: 'Food' });
    makeCard(mockDb, { deckId: deck.id });
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId(`deck-row-${deck.id}-count`)).toHaveTextContent('1 card');
  });

  it('renames a deck and changes its color (deck screen → Edit deck)', async () => {
    const deck = makeDeck(mockDb, { name: 'Old name', color: '0' });
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId(`deck-row-${deck.id}`));
    await fireEvent.press(await screen.findByTestId('edit-deck'));

    const nameInput = await screen.findByTestId('deck-name-input');
    expect(nameInput).toHaveDisplayValue('Old name');
    await fireEvent.changeText(nameInput, 'New name');
    await fireEvent.press(screen.getByTestId('deck-color-6'));
    await fireEvent.press(screen.getByTestId('deck-save'));

    expect(await screen.findByTestId('deck-title')).toHaveTextContent('New name');
    expect(listDecks(mockDb)[0]).toMatchObject({ name: 'New name', color: '6' });
  });

  it('deletes a deck after confirmation', async () => {
    const deck = makeDeck(mockDb, { name: 'Doomed' });
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.style === 'destructive')?.onPress?.();
    });
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/edit` });
    await fireEvent.press(await screen.findByTestId('deck-delete'));

    expect(Alert.alert).toHaveBeenCalledWith(
      'Delete this deck?',
      '“Doomed” and all its cards will be deleted.',
      expect.any(Array),
    );
    await waitFor(() => expect(listDecks(mockDb)).toEqual([]));
  });

  it('keeps the deck when deletion is cancelled', async () => {
    const deck = makeDeck(mockDb, { name: 'Safe' });
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.style === 'cancel')?.onPress?.();
    });
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/edit` });
    await fireEvent.press(await screen.findByTestId('deck-delete'));
    expect(listDecks(mockDb)).toHaveLength(1);
    expect(screen.getByTestId('deck-name-input')).toHaveDisplayValue('Safe');
  });

  it('returns to the decks list after saving a deck opened directly (deep link)', async () => {
    const deck = makeDeck(mockDb, { name: 'Linked' });
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/edit` });
    await fireEvent.changeText(await screen.findByTestId('deck-name-input'), 'Linked 2');
    await fireEvent.press(screen.getByTestId('deck-save'));
    expect(await screen.findByTestId('screen-decks')).toBeOnTheScreen();
    expect(screen.getByText('Linked 2')).toBeOnTheScreen();
  });

  it('shows "not found" for a deck that does not exist', async () => {
    await renderRouter(appRoutes, { initialUrl: '/deck/missing/edit' });
    expect(await screen.findByText('This deck no longer exists.')).toBeOnTheScreen();
  });

  it('keeps decks after the app restarts', async () => {
    const first = await renderRouter(appRoutes, { initialUrl: '/' });
    await createDeckThroughUi('Persistent');
    await first.unmount();

    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByText('Persistent')).toBeOnTheScreen();
  });
});
