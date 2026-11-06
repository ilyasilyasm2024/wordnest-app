import * as DocumentPicker from 'expo-document-picker';
import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, Platform } from 'react-native';
import * as Sharing from 'expo-sharing';

import type { AppDatabase } from '@/db';
import { getSupabase } from '@/features/account/client';
import { createCard, listCards } from '@/features/cards/repository';
import { createDeck, listDecks } from '@/features/decks/repository';
import { buildDeckPackage } from '@/features/share/repository';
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
jest.mock('@/features/sync/hooks', () => ({
  ...jest.requireActual('@/features/sync/hooks'),
  useSyncRunner: () => {},
}));

const fsMock = FileSystem as unknown as { __files: Set<string>; __contents: Map<string, string> };
const picker = jest.mocked(DocumentPicker);
const sharing = jest.mocked(Sharing);
const mockedGetSupabase = jest.mocked(getSupabase);

beforeEach(() => {
  mockDb = createTestDb();
  fsMock.__files.clear();
  fsMock.__contents.clear();
  jest.clearAllMocks();
});
afterEach(() => {
  mockedGetSupabase.mockReturnValue(null);
  jest.restoreAllMocks();
});

function kitchenPackage() {
  const other = createTestDb();
  const deck = createDeck(
    other,
    { name: 'Kitchen', sourceLang: 'en', targetLang: 'fr' },
    new Date(),
  );
  createCard(other, deck.id, { term: 'knife', translation: 'couteau' }, new Date());
  createCard(other, deck.id, { term: 'fork', translation: 'fourchette' }, new Date());
  return buildDeckPackage(other, deck.id, new Date())!;
}

describe('Save a deck on this phone', () => {
  const folderPicker = jest.mocked(
    (FileSystem.Directory as unknown as { pickDirectoryAsync: jest.Mock }).pickDirectoryAsync,
  );
  // What landed in the picked folder (the mock keeps one slash after "content:").
  const inDownloads = (name: string) =>
    [...fsMock.__contents].find(
      ([uri]) => /^content:\/+downloads\//.test(uri) && uri.endsWith(`/${name}`),
    )?.[1];
  async function openShare() {
    const deck = createDeck(
      mockDb,
      { name: 'My words', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    createCard(mockDb, deck.id, { term: 'apple', translation: 'la pomme' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/share-deck?deckId=${deck.id}` });
  }

  it('Android: the WordNest file, the CSV and the PDF go into the folder the user picks', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.mocked(Print.printToFileAsync).mockResolvedValue({
      uri: 'file:///print/x.pdf',
      base64: 'JVBERi0xLjQ=',
      numberOfPages: 1,
    } as never);
    await openShare();

    await fireEvent.press(await screen.findByTestId('save-file'));
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        'Saved',
        '“My-words.wordnest.json” is in the folder you chose.',
      ),
    );
    const saved = inDownloads('My-words.wordnest.json');
    expect(JSON.parse(saved!)).toMatchObject({
      format: 'wordnest-deck',
      deck: { name: 'My words' },
    });

    await fireEvent.press(screen.getByTestId('save-csv'));
    await waitFor(() => expect(inDownloads('My-words.csv')).toMatch(/apple.*la pomme/));

    await fireEvent.press(screen.getByTestId('save-pdf'));
    await waitFor(() => expect(inDownloads('My-words.pdf')).toBe('JVBERi0xLjQ='));
    expect(folderPicker).toHaveBeenCalledTimes(3);
    // Saving never opens the share sheet.
    expect(sharing.shareAsync).not.toHaveBeenCalled();
  });

  it('Android: closing the folder picker saves nothing and says nothing', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    folderPicker.mockRejectedValueOnce(new Error('The file picker was cancelled by the user'));
    await openShare();
    await fireEvent.press(await screen.findByTestId('save-csv'));
    await waitFor(() => expect(folderPicker).toHaveBeenCalled());
    expect(alert).not.toHaveBeenCalled();
    expect([...fsMock.__files].some((uri) => uri.startsWith('content:'))).toBe(false);
  });

  it('a save failure is explained', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    folderPicker.mockRejectedValueOnce(new Error('No space left'));
    await openShare();
    await fireEvent.press(await screen.findByTestId('save-file'));
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        "Couldn't save the file",
        expect.stringContaining('No space left'),
      ),
    );
  });

  it('iOS: the share sheet opens, where "Save to Files" is', async () => {
    await openShare();
    await fireEvent.press(await screen.findByTestId('save-csv'));
    await waitFor(() => expect(sharing.shareAsync).toHaveBeenCalled());
    expect(folderPicker).not.toHaveBeenCalled();
  });
});

describe('Share a deck', () => {
  it('sends the deck as a .wordnest.json file without an account', async () => {
    const deck = createDeck(
      mockDb,
      { name: 'My words', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    createCard(mockDb, deck.id, { term: 'apple', translation: 'pomme' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId('share-deck'));
    await fireEvent.press(await screen.findByTestId('share-file'));
    await waitFor(() => expect(sharing.shareAsync).toHaveBeenCalled());
    const [uri, options] = sharing.shareAsync.mock.calls[0];
    expect(uri).toMatch(/My-words\.wordnest\.json$/);
    expect(options).toMatchObject({ mimeType: 'application/json' });
    expect(JSON.parse(fsMock.__contents.get(uri)!)).toMatchObject({
      format: 'wordnest-deck',
      version: 1,
      deck: { name: 'My words' },
      cards: [expect.objectContaining({ term: 'apple' })],
    });
  });

  it('shares the deck as a branded PDF, one word per row', async () => {
    const deck = createDeck(
      mockDb,
      { name: 'Kitchen', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    createCard(
      mockDb,
      deck.id,
      { term: 'knife', translation: 'couteau' },
      new Date(Date.now() - 1000),
    );
    createCard(mockDb, deck.id, { term: 'fork', translation: 'fourchette' }, new Date());
    fsMock.__files.add('file:///cache/Print/abc.pdf');
    await renderRouter(appRoutes, { initialUrl: `/share-deck?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('share-pdf'));
    await waitFor(() => expect(sharing.shareAsync).toHaveBeenCalled());
    const { html } = jest.mocked(Print.printToFileAsync).mock.calls[0][0] as { html: string };
    expect(html).toContain('Kitchen');
    expect(html).toContain('English → French · 2 cards');
    expect(html.indexOf('knife')).toBeLessThan(html.indexOf('fork'));
    expect(html).toContain('Made with WordNest');
    const [uri, options] = sharing.shareAsync.mock.calls[0];
    expect(uri).toMatch(/Kitchen\.pdf$/);
    expect(options).toMatchObject({ mimeType: 'application/pdf' });
  });

  it('the PDF shows the pictures of the words', async () => {
    const deck = createDeck(
      mockDb,
      { name: 'Pics', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    createCard(
      mockDb,
      deck.id,
      { term: 'apple', translation: 'pomme', imageUri: 'file:///document/card-images/a.jpg' },
      new Date(),
    );
    createCard(mockDb, deck.id, { term: 'pear', translation: 'poire' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/share-deck?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('share-pdf'));
    await waitFor(() => expect(Print.printToFileAsync).toHaveBeenCalled());
    const { html } = jest.mocked(Print.printToFileAsync).mock.calls[0][0] as { html: string };
    expect(html.match(/class="pic"/g)).toHaveLength(1);
    expect(html).toContain('data:image/jpeg;base64,QUJD');
  });

  it('a PDF failure is explained instead of doing nothing', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.mocked(Print.printToFileAsync).mockRejectedValueOnce(new Error('Print module missing'));
    const deck = createDeck(
      mockDb,
      { name: 'Kitchen', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    await renderRouter(appRoutes, { initialUrl: `/share-deck?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('share-pdf'));
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        "Couldn't create the PDF",
        expect.stringContaining('Print module missing'),
      ),
    );
  });

  it('writes the PDF into the app cache from base64 (Expo Go cannot share the printer file)', async () => {
    const deck = createDeck(
      mockDb,
      { name: 'Kitchen', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    await renderRouter(appRoutes, { initialUrl: `/share-deck?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('share-pdf'));
    await waitFor(() => expect(sharing.shareAsync).toHaveBeenCalled());
    expect(Print.printToFileAsync).toHaveBeenCalledWith(expect.objectContaining({ base64: true }));
    const [uri] = sharing.shareAsync.mock.calls[0];
    expect(uri).not.toContain('/Print/');
    expect(fsMock.__contents.get(uri)).toBe('JVBERi0xLjQ=');
  });

  it('a friend imports the received file as a new deck', async () => {
    const uri = 'file:///cache/picked/Kitchen.wordnest.json';
    fsMock.__files.add(uri);
    fsMock.__contents.set(uri, kitchenPackage());
    picker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri, name: 'Kitchen.wordnest.json' }],
    } as never);
    await renderRouter(appRoutes, { initialUrl: '/import' });
    await fireEvent.press(await screen.findByTestId('import-choose'));
    expect(await screen.findByTestId('package-name')).toHaveTextContent('Kitchen');
    await fireEvent.press(screen.getByTestId('package-import'));
    expect(await screen.findByTestId('screen-deck')).toBeOnTheScreen();
    const [deck] = listDecks(mockDb);
    expect(
      listCards(mockDb, deck.id)
        .map((c) => c.term)
        .sort(),
    ).toEqual(['fork', 'knife']);
  });

  it('the picker shows every file type (Android gives shared .json files generic types)', async () => {
    await renderRouter(appRoutes, { initialUrl: '/import' });
    expect(await screen.findByTestId('import-choose')).toHaveTextContent(/WordNest or CSV/);
    await fireEvent.press(screen.getByTestId('import-choose'));
    expect(picker.getDocumentAsync).toHaveBeenCalledWith(expect.objectContaining({ type: '*/*' }));
  });

  it('reads files shared by other apps (content:// URI, byte-order mark)', async () => {
    jest
      .mocked(LegacyFileSystem.readAsStringAsync)
      .mockResolvedValueOnce(`\uFEFF${kitchenPackage()}`);
    picker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'content://com.whatsapp.provider/doc/1', name: 'Kitchen.wordnest.json' }],
    } as never);
    await renderRouter(appRoutes, { initialUrl: '/import' });
    await fireEvent.press(await screen.findByTestId('import-choose'));
    expect(await screen.findByTestId('package-name')).toHaveTextContent('Kitchen');
  });

  it('when a file really cannot be read, the reason is shown', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    picker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'content://gone/1', name: 'Kitchen.wordnest.json' }],
    } as never);
    jest.spyOn(global, 'fetch').mockRejectedValueOnce(new TypeError('Network request failed'));
    await renderRouter(appRoutes, { initialUrl: '/import' });
    await fireEvent.press(await screen.findByTestId('import-choose'));
    expect(await screen.findByTestId('import-message')).toHaveTextContent(
      /Could not read this file\.[\s\S]*Unsupported URI/,
    );
  });

  it('a file type that cannot be imported is refused with a clear message', async () => {
    const uri = 'file:///cache/picked/photo.pdf';
    fsMock.__files.add(uri);
    fsMock.__contents.set(uri, '%PDF');
    picker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri, name: 'photo.pdf' }],
    } as never);
    await renderRouter(appRoutes, { initialUrl: '/import' });
    await fireEvent.press(await screen.findByTestId('import-choose'));
    expect(await screen.findByTestId('import-message')).toHaveTextContent(
      /\.wordnest\.json or \.csv/,
    );
    expect(listDecks(mockDb)).toEqual([]);
  });

  it('a file from a newer app version is refused with a clear message', async () => {
    const uri = 'file:///cache/picked/new.wordnest.json';
    fsMock.__files.add(uri);
    fsMock.__contents.set(uri, JSON.stringify({ ...JSON.parse(kitchenPackage()), version: 2 }));
    picker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri, name: 'new.wordnest.json' }],
    } as never);
    await renderRouter(appRoutes, { initialUrl: '/import' });
    await fireEvent.press(await screen.findByTestId('import-choose'));
    expect(await screen.findByTestId('import-message')).toHaveTextContent(/newer WordNest/);
    expect(listDecks(mockDb)).toEqual([]);
  });
});
