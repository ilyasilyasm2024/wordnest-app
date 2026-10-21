import { cards, cardTags, decks } from '@/db/schema';
import { listCards } from '@/features/cards/repository';
import * as tagsRepo from '@/features/tags/repository';
import { getCardTags } from '@/features/tags/repository';
import { createTestDb, fixedNow, makeDeck } from '@/test-utils';

import type { ImportItem } from '../csv';
import { countDuplicates, getExportCards, importCards, importIntoNewDeck } from '../repository';

const now = fixedNow();
const item = (
  term: string,
  translation = `${term}-t`,
  tags: string[] = [],
  line = 1,
): ImportItem => ({
  input: { term, translation },
  tags,
  line,
});

afterEach(() => jest.restoreAllMocks());

describe('importCards', () => {
  it('imports cards with their tags', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    expect(
      importCards(db, deck.id, [item('apple', 'pomme', ['food']), item('book')], 'skip', now),
    ).toEqual({
      imported: 2,
      skipped: 0,
    });
    const [book, apple] = listCards(db, deck.id);
    expect(apple.term).toBe('apple');
    expect(getCardTags(db, apple.id).map((t) => t.name)).toEqual(['food']);
    expect(getCardTags(db, book.id)).toEqual([]);
  });

  it('skips words already in the deck or repeated in the file, or keeps them', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    importCards(db, deck.id, [item('Apple')], 'skip', now);
    const items = [item('apple'), item('pear'), item('PEAR')];
    expect(countDuplicates(db, deck.id, items)).toBe(2);
    expect(importCards(db, deck.id, items, 'skip', now)).toEqual({ imported: 1, skipped: 2 });
    expect(importCards(db, deck.id, items, 'keep', now)).toEqual({ imported: 3, skipped: 0 });
    expect(countDuplicates(db, undefined, items)).toBe(1); // new deck: only in-file repeats
  });

  it('is all or nothing: a failure midway leaves the database unchanged', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    let calls = 0;
    jest.spyOn(tagsRepo, 'setCardTags').mockImplementation(() => {
      calls += 1;
      if (calls === 2) throw new Error('disk full');
    });
    expect(() =>
      importCards(
        db,
        deck.id,
        [item('a', 'a', ['x']), item('b', 'b', ['y']), item('c')],
        'keep',
        now,
      ),
    ).toThrow('disk full');
    expect(db.select().from(cards).all()).toEqual([]);
    expect(db.select().from(cardTags).all()).toEqual([]);
  });
});

describe('importIntoNewDeck', () => {
  it('creates the deck and its cards together', () => {
    const db = createTestDb();
    const result = importIntoNewDeck(
      db,
      { name: 'Imported', sourceLang: 'en', targetLang: 'fr' },
      [item('apple'), item('book')],
      'skip',
      now,
    );
    expect(result).toMatchObject({ imported: 2, skipped: 0, deck: { name: 'Imported' } });
    expect(listCards(db, result.deck.id)).toHaveLength(2);
  });

  it('creates no deck when the import fails', () => {
    const db = createTestDb();
    jest.spyOn(tagsRepo, 'setCardTags').mockImplementation(() => {
      throw new Error('boom');
    });
    expect(() =>
      importIntoNewDeck(
        db,
        { name: 'X', sourceLang: 'en', targetLang: 'fr' },
        [item('a', 'a', ['t'])],
        'keep',
        now,
      ),
    ).toThrow();
    expect(db.select().from(decks).all()).toEqual([]);
  });
});

describe('getExportCards', () => {
  it('exports live cards oldest first with tag names', () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    importCards(db, deck.id, [item('first', 'premier', ['a', 'b']), item('second')], 'keep', now);
    expect(getExportCards(db, deck.id)).toEqual([
      {
        term: 'first',
        translation: 'premier',
        transcription: null,
        example: null,
        exampleTranslation: null,
        notes: null,
        tags: ['a', 'b'],
      },
      {
        term: 'second',
        translation: 'second-t',
        transcription: null,
        example: null,
        exampleTranslation: null,
        notes: null,
        tags: [],
      },
    ]);
  });
});
