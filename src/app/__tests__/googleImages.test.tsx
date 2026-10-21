import * as FileSystem from 'expo-file-system';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { listCards } from '@/features/cards/repository';
import { googleImagesUrl } from '@/features/cards/images';
import { createDeck } from '@/features/decks/repository';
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

const fsMock = FileSystem as unknown as {
  File: { downloadFileAsync: jest.Mock };
  __files: Set<string>;
};

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
});

/** Simulates a tap on a picture in the Google Images page (the injected script's message). */
async function tapPicture(src: string) {
  const web = screen.getByTestId('image-search-web');
  await act(async () => web.props.onMessage({ nativeEvent: { data: JSON.stringify({ src }) } }));
}

async function openSearch() {
  const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
  await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
  expect(await screen.findByTestId('card-search-google')).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId('card-term-input'), 'apple');
  await fireEvent.press(screen.getByTestId('card-search-google'));
  return deck;
}

describe('Search a picture on Google Images (inside the app)', () => {
  it('builds the Google Images search for the word', () => {
    expect(googleImagesUrl(' red apple ')).toBe(
      'https://www.google.com/search?tbm=isch&q=red%20apple',
    );
  });

  it('opens Google Images for the word; tapping a picture and "Use" puts it on the card', async () => {
    const deck = await openSearch();
    const web = await screen.findByTestId('image-search-web');
    expect(web.props.source).toEqual({ uri: 'https://www.google.com/search?tbm=isch&q=apple' });
    expect(screen.getByTestId('image-search-input')).toHaveDisplayValue('apple');

    await tapPicture('https://example.com/apple.jpg');
    expect(screen.getByTestId('image-search-panel')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('image-search-use'));

    await waitFor(() => expect(screen.queryByTestId('image-search-web')).toBeNull());
    expect(fsMock.File.downloadFileAsync).toHaveBeenCalledWith(
      'https://example.com/apple.jpg',
      expect.anything(),
    );
    expect(await screen.findByTestId('card-picture-preview')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('card-translation-input'), 'pomme');
    await fireEvent.press(screen.getByTestId('card-save'));
    await waitFor(() =>
      expect(listCards(mockDb, deck.id)[0]?.imageUri).toMatch(/^file:\/\/\/document\/.*\.jpg$/),
    );
  });

  it('thumbnails sent as data URIs work too; "Choose another" keeps searching', async () => {
    await openSearch();
    await screen.findByTestId('image-search-web');
    await tapPicture('data:image/jpeg;base64,AAAA');
    await fireEvent.press(screen.getByTestId('image-search-another'));
    expect(screen.queryByTestId('image-search-panel')).toBeNull();
    await tapPicture('data:image/jpeg;base64,BBBB');
    await fireEvent.press(screen.getByTestId('image-search-use'));
    expect(await screen.findByTestId('card-picture-preview')).toBeOnTheScreen();
    expect(fsMock.File.downloadFileAsync).not.toHaveBeenCalled();
  });

  it('searching another word reloads the results', async () => {
    await openSearch();
    await screen.findByTestId('image-search-web');
    await fireEvent.changeText(screen.getByTestId('image-search-input'), 'green apple');
    await fireEvent.press(screen.getByTestId('image-search-go'));
    expect(screen.getByTestId('image-search-web').props.source).toEqual({
      uri: 'https://www.google.com/search?tbm=isch&q=green%20apple',
    });
  });
});
