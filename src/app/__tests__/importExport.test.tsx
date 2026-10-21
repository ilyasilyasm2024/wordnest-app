import fs from 'fs';
import path from 'path';

import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { createCard, deleteCard, listCards } from '@/features/cards/repository';
import { listDecks } from '@/features/decks/repository';
import { getCardTags, setCardTags } from '@/features/tags/repository';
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

const fsMock = FileSystem as unknown as { __files: Set<string>; __contents: Map<string, string> };
const picker = jest.mocked(DocumentPicker);
const sharing = jest.mocked(Sharing);

function provideFile(name: string, text: string) {
  const uri = `file:///cache/picked/${name}`;
  fsMock.__files.add(uri);
  fsMock.__contents.set(uri, text);
  picker.getDocumentAsync.mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri, name }],
  } as never);
}

const fixture = fs.readFileSync(
  path.join(__dirname, '../../features/import-export/__fixtures__/sample-semicolon.csv'),
  'utf8',
);

beforeEach(() => {
  mockDb = createTestDb();
  fsMock.__files.clear();
  fsMock.__contents.clear();
  jest.clearAllMocks();
});

afterEach(() => jest.restoreAllMocks());

describe('CSV import into a deck', () => {
  it('detects the header, previews, reports problems and imports with tags', async () => {
    const deck = makeDeck(mockDb, { name: 'Words' });
    createCard(mockDb, deck.id, { term: 'Book', translation: 'كتاب' }, new Date());
    provideFile('words.csv', fixture);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId('import-csv'));
    await fireEvent.press(await screen.findByTestId('import-choose'));

    expect(await screen.findByTestId('import-file')).toHaveTextContent('File: words.csv');
    expect(screen.getByTestId('import-header-yes')).toBeSelected();
    expect(screen.getByTestId('map-term-0')).toBeSelected();
    expect(screen.getByTestId('map-tags-3')).toBeSelected();
    expect(screen.getByTestId('import-ready')).toHaveTextContent('2 words ready to import');
    expect(screen.getByTestId('import-errors')).toHaveTextContent(/2 rows skipped/);
    expect(screen.getByTestId('import-errors')).toHaveTextContent(/Line 4: missing Word/);
    expect(screen.getByTestId('import-duplicates')).toHaveTextContent('1 word already exists');

    await fireEvent.press(screen.getByTestId('import-run'));
    expect(await screen.findByTestId('import-done')).toHaveTextContent('1 word imported');
    expect(screen.getByTestId('import-skipped')).toHaveTextContent('1 skipped');

    const apple = listCards(mockDb, deck.id).find((card) => card.term === 'apple')!;
    expect(apple.example).toBe('I eat an apple; every day');
    expect(getCardTags(mockDb, apple.id).map((t) => t.name)).toEqual(['food', 'fruit']);

    await fireEvent.press(screen.getByTestId('import-finish'));
    expect(await screen.findByTestId('screen-deck')).toBeOnTheScreen();
  });

  it('lets you remap columns and keep duplicates', async () => {
    const deck = makeDeck(mockDb);
    provideFile('plain.csv', 'pomme,apple\npomme,apple\n');
    await renderRouter(appRoutes, { initialUrl: `/import?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('import-choose'));
    expect(await screen.findByTestId('import-header-no')).toBeSelected();
    await fireEvent.press(screen.getByTestId('map-term-1'));
    await fireEvent.press(screen.getByTestId('map-translation-0'));
    await fireEvent.press(screen.getByTestId('import-dup-keep'));
    await fireEvent.press(screen.getByTestId('import-run'));
    expect(await screen.findByTestId('import-done')).toHaveTextContent('2 words imported');
    expect(listCards(mockDb, deck.id).map((c) => [c.term, c.translation])).toEqual([
      ['apple', 'pomme'],
      ['apple', 'pomme'],
    ]);
  });

  it('says so when the file is empty, and does nothing when canceled', async () => {
    const deck = makeDeck(mockDb);
    await renderRouter(appRoutes, { initialUrl: `/import?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('import-choose'));
    expect(screen.queryByTestId('import-file')).toBeNull();

    provideFile('empty.csv', '\n\n');
    await fireEvent.press(screen.getByTestId('import-choose'));
    expect(await screen.findByTestId('import-message')).toHaveTextContent(
      'This file has no rows to import.',
    );
  });
});

describe('CSV import into a new deck', () => {
  it('creates the deck from the Decks tab', async () => {
    provideFile('Travel phrases.csv', 'word,translation\nhello,bonjour\nthanks,merci\n');
    await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('import-csv-new'));
    await fireEvent.press(await screen.findByTestId('import-choose'));
    expect(await screen.findByTestId('import-deck-name')).toHaveDisplayValue('Travel phrases');
    await fireEvent.press(screen.getByTestId('import-target-lang-fr'));
    await fireEvent.press(screen.getByTestId('import-run'));

    expect(await screen.findByTestId('import-done')).toHaveTextContent('2 words imported');
    expect(listDecks(mockDb).map((d) => [d.name, d.sourceLang, d.targetLang, d.cardCount])).toEqual(
      [['Travel phrases', 'en', 'fr', 2]],
    );
  });
});

describe('CSV export', () => {
  it('shares a UTF-8 CSV of the deck with tags', async () => {
    const deck = makeDeck(mockDb, { name: 'English – Basics' });
    const card = createCard(mockDb, deck.id, { term: 'apple', translation: 'تفاحة' }, new Date());
    setCardTags(mockDb, card.id, ['food'], new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId('export-csv'));

    await waitFor(() => expect(sharing.shareAsync).toHaveBeenCalled());
    const [uri, options] = sharing.shareAsync.mock.calls[0];
    expect(uri).toBe('file:///cache/English-Basics.csv');
    expect(options).toMatchObject({ mimeType: 'text/csv' });
    expect(fsMock.__contents.get(uri)).toBe(
      '﻿term,translation,transcription,example,example_translation,notes,tags\napple,تفاحة,,,,,food\n',
    );
  });

  it('explains when there is nothing to export', async () => {
    const deck = makeDeck(mockDb);
    createCard(mockDb, deck.id, { term: 'a', translation: 'a' }, new Date());
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    deleteCard(mockDb, listCards(mockDb, deck.id)[0].id, new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId('export-csv'));
    expect(Alert.alert).toHaveBeenCalledWith('This deck has no words to export.');
    expect(sharing.shareAsync).not.toHaveBeenCalled();
  });
});
