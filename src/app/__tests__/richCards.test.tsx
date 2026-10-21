import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { createCard, getCard, listCards } from '@/features/cards/repository';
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

const files = (FileSystem as unknown as { __files: Set<string> }).__files;
const picker = jest.mocked(ImagePicker);
const pickOnce = () =>
  picker.launchImageLibraryAsync.mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: 'file:///picker/tmp.jpg', width: 800, height: 600 }],
  } as never);

beforeEach(() => {
  mockDb = createTestDb();
  files.clear();
  jest.clearAllMocks();
});

afterEach(() => jest.restoreAllMocks());

describe('Rich cards', () => {
  it('saves transcription, example translation and a picture from the gallery', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fireEvent.changeText(await screen.findByTestId('card-term-input'), 'apple');
    await fireEvent.changeText(screen.getByTestId('card-transcription-input'), '/ˈæp.əl/');
    await fireEvent.changeText(screen.getByTestId('card-translation-input'), 'pomme');
    await fireEvent.changeText(screen.getByTestId('card-example-input'), 'I eat an apple.');
    await fireEvent.changeText(
      screen.getByTestId('card-example-translation-input'),
      'Je mange une pomme.',
    );
    pickOnce();
    await fireEvent.press(screen.getByTestId('card-choose-picture'));
    expect(await screen.findByTestId('card-picture-preview')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('card-save'));

    await waitFor(() => expect(listCards(mockDb, deck.id)).toHaveLength(1));
    const card = listCards(mockDb, deck.id)[0];
    expect(card).toMatchObject({
      transcription: '/ˈæp.əl/',
      exampleTranslation: 'Je mange une pomme.',
    });
    expect(card.imageUri).toMatch(/card-images\/.+\.jpg$/);
    expect(files.has(card.imageUri!)).toBe(true);
  });

  it('a canceled picker changes nothing', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fireEvent.press(await screen.findByTestId('card-choose-picture'));
    await waitFor(() => expect(picker.launchImageLibraryAsync).toHaveBeenCalled());
    expect(screen.queryByTestId('card-picture-preview')).toBeNull();
    expect(files.size).toBe(0);
  });

  it('explains when the camera is not allowed', async () => {
    const deck = makeDeck(mockDb);
    picker.requestCameraPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fireEvent.press(await screen.findByTestId('card-take-photo'));
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenCalledWith('Camera not allowed', expect.any(String)),
    );
  });

  it('replacing or removing a picture deletes the old file on save', async () => {
    const deck = makeDeck(mockDb);
    const oldUri = 'file:///document/card-images/old.jpg';
    files.add(oldUri);
    const card = createCard(
      mockDb,
      deck.id,
      { term: 'apple', translation: 'pomme', imageUri: oldUri },
      new Date(),
    );
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId(`card-row-${card.id}`));
    expect(await screen.findByTestId('card-picture-preview')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('card-remove-picture'));
    await fireEvent.press(screen.getByTestId('card-save'));

    await waitFor(() => expect(getCard(mockDb, card.id)?.imageUri).toBeNull());
    expect(files.has(oldUri)).toBe(false);
  });

  it('shows picture, transcription and example on the back of the flashcard', async () => {
    const deck = makeDeck(mockDb);
    createCard(
      mockDb,
      deck.id,
      {
        term: 'apple',
        translation: 'pomme',
        transcription: '/ˈæp.əl/',
        example: 'I eat an apple.',
        exampleTranslation: 'Je mange une pomme.',
        imageUri: 'file:///document/card-images/a.jpg',
      },
      new Date(Date.now() - 1000),
    );
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    expect(screen.queryByTestId('card-extras')).toBeNull();
    await fireEvent.press(await screen.findByTestId('show-answer'));
    expect(screen.getByTestId('card-extras-image')).toBeOnTheScreen();
    expect(screen.getByTestId('card-extras-transcription')).toHaveTextContent('/ˈæp.əl/');
    expect(screen.getByTestId('card-extras-example-translation')).toHaveTextContent(
      'Je mange une pomme.',
    );
  });

  it('shows the extras in the write-mode feedback', async () => {
    const deck = makeDeck(mockDb);
    createCard(
      mockDb,
      deck.id,
      { term: 'apple', translation: 'pomme', example: 'I eat an apple.' },
      new Date(),
    );
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=write` });
    expect(screen.queryByTestId('card-extras')).toBeNull();
    await fireEvent.changeText(await screen.findByTestId('write-input'), 'apple');
    await fireEvent.press(screen.getByTestId('write-check'));
    expect(screen.getByTestId('card-extras-example')).toHaveTextContent('I eat an apple.');
  });
});
