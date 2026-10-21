import fs from 'fs';
import path from 'path';

import {
  buildImport,
  exportCsv,
  exportFileName,
  guessMapping,
  parseCsv,
  type ExportCard,
} from '../csv';

const fixture = (name: string) =>
  fs.readFileSync(path.join(__dirname, '..', '__fixtures__', name), 'utf8');

describe('parseCsv', () => {
  it.each([
    ['comma', 'a,b\nc,d', ','],
    ['semicolon', 'a;b\nc;d', ';'],
    ['tab', 'a\tb\nc\td', '\t'],
  ])('detects the %s delimiter', (_label, text, delimiter) => {
    const parsed = parseCsv(text);
    expect(parsed.delimiter).toBe(delimiter);
    expect(parsed.rows).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
  });

  it('handles quotes, delimiters and line breaks inside fields', () => {
    const parsed = parseCsv('term,example\n"ice, cream","line one\nline two"\n"say ""hi""",x');
    expect(parsed.rows).toEqual([
      ['term', 'example'],
      ['ice, cream', 'line one\nline two'],
      ['say "hi"', 'x'],
    ]);
  });

  it('strips the UTF-8 BOM, skips blank lines and keeps Arabic text', () => {
    const parsed = parseCsv(fixture('sample-semicolon.csv'));
    expect(parsed.rows[0][0]).toBe('word');
    expect(parsed.rows).toHaveLength(5);
    expect(parsed.rows[1]).toEqual(['apple', 'تفاحة', 'I eat an apple; every day', 'food, fruit']);
    expect(parsed.columnCount).toBe(4);
  });

  it('returns no rows for an empty file', () => {
    expect(parseCsv('﻿\n\n').rows).toEqual([]);
  });
});

describe('guessMapping', () => {
  it('recognizes English, French and Arabic headers in any order', () => {
    expect(guessMapping([['Notes', 'Word', 'Translation', 'Example', 'Tags']])).toEqual({
      hasHeader: true,
      mapping: { notes: 0, term: 1, translation: 2, example: 3, tags: 4 },
    });
    expect(guessMapping([['mot', 'traduction', 'exemple']]).mapping).toEqual({
      term: 0,
      translation: 1,
      example: 2,
    });
    expect(guessMapping([['الكلمة', 'الترجمة']]).mapping).toEqual({ term: 0, translation: 1 });
    expect(
      guessMapping([['term', 'translation', 'example_translation']]).mapping.exampleTranslation,
    ).toBe(2);
  });

  it('falls back to columns 1 and 2 without a recognizable header', () => {
    expect(guessMapping([['apple', 'pomme']])).toEqual({
      hasHeader: false,
      mapping: { term: 0, translation: 1 },
    });
    expect(guessMapping([])).toEqual({ hasHeader: false, mapping: { term: 0, translation: 1 } });
  });
});

describe('buildImport', () => {
  it('builds cards, splits tags and reports rows missing a word or translation', () => {
    const { rows } = parseCsv(fixture('sample-semicolon.csv'));
    const { hasHeader, mapping } = guessMapping(rows);
    const { items, errors } = buildImport(rows, mapping, hasHeader);

    expect(items.map((item) => [item.input.term, item.input.translation, item.tags])).toEqual([
      ['apple', 'تفاحة', ['food', 'fruit']],
      ['book', 'كتاب', []],
    ]);
    expect(items[0].input.example).toBe('I eat an apple; every day');
    expect(items[1].input.example).toBeNull();
    expect(errors).toEqual([
      { line: 4, reason: 'missingTerm' },
      { line: 5, reason: 'missingTranslation' },
    ]);
  });

  it('imports the first row too when it is not a header', () => {
    const { items } = buildImport([['apple', 'pomme']], { term: 0, translation: 1 }, false);
    expect(items).toHaveLength(1);
  });
});

describe('export', () => {
  const cards: ExportCard[] = [
    {
      term: 'ice, cream',
      translation: 'glace',
      transcription: null,
      example: 'She said "yum"',
      exampleTranslation: null,
      notes: 'line 1\nline 2',
      tags: ['food', 'sweet'],
    },
    {
      term: 'كتاب',
      translation: 'book',
      transcription: null,
      example: null,
      exampleTranslation: null,
      notes: null,
      tags: [],
    },
  ];

  it('writes a BOM, a header and quoted fields', () => {
    const csv = exportCsv(cards);
    expect(
      csv.startsWith('﻿term,translation,transcription,example,example_translation,notes,tags\n'),
    ).toBe(true);
    expect(csv).toContain('"ice, cream"');
    expect(csv).toContain('"She said ""yum"""');
  });

  it('round-trips: export → parse → import gives the same cards', () => {
    const { rows } = parseCsv(exportCsv(cards));
    const { hasHeader, mapping } = guessMapping(rows);
    const { items, errors } = buildImport(rows, mapping, hasHeader);
    expect(errors).toEqual([]);
    expect(
      items.map(({ input, tags }) => ({
        term: input.term,
        translation: input.translation,
        transcription: input.transcription,
        example: input.example,
        exampleTranslation: input.exampleTranslation,
        notes: input.notes,
        tags,
      })),
    ).toEqual(cards);
  });

  it('makes safe file names', () => {
    expect(exportFileName('English – Basics!')).toBe('English-Basics.csv');
    expect(exportFileName('كلمات يومية')).toBe('كلمات-يومية.csv');
    expect(exportFileName('***')).toBe('deck.csv');
  });
});
