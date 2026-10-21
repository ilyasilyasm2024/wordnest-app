import Papa from 'papaparse';

import type { CardInput } from '@/features/cards/validation';
import { normalizeForCompare } from '@/lib/text';

/** Card fields a CSV column can be mapped to. */
export const IMPORT_FIELDS = [
  'term',
  'translation',
  'transcription',
  'example',
  'exampleTranslation',
  'notes',
  'tags',
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

/** Column index per field (`undefined` = not imported). Term and translation are required. */
export type ColumnMapping = Partial<Record<ImportField, number>>;

export type ParsedCsv = {
  rows: string[][];
  delimiter: string;
  columnCount: number;
};

/** Parses CSV/TSV text: strips a UTF-8 BOM, guesses `,` `;` tab or `|`, skips blank lines. */
export function parseCsv(text: string): ParsedCsv {
  const clean = text.replace(/^﻿/, '');
  const result = Papa.parse<string[]>(clean, {
    delimitersToGuess: [',', ';', '\t', '|'],
    skipEmptyLines: 'greedy',
  });
  const rows = result.data.map((row) => row.map((cell) => (cell ?? '').trim()));
  return {
    rows,
    delimiter: result.meta.delimiter,
    columnCount: rows.reduce((max, row) => Math.max(max, row.length), 0),
  };
}

/** Header names recognized for each field (English, French, Arabic). */
const HEADER_NAMES: Record<ImportField, string[]> = {
  term: ['term', 'word', 'front', 'expression', 'mot', 'terme', 'kelma', 'الكلمة', 'كلمة'],
  translation: [
    'translation',
    'meaning',
    'back',
    'definition',
    'traduction',
    'sens',
    'الترجمة',
    'ترجمة',
    'المعنى',
  ],
  transcription: ['transcription', 'pronunciation', 'phonetic', 'ipa', 'prononciation', 'النطق'],
  example: ['example', 'sentence', 'exemple', 'phrase', 'مثال'],
  exampleTranslation: [
    'example translation',
    'example_translation',
    'traduction exemple',
    'traduction de l exemple',
    'ترجمة المثال',
  ],
  notes: ['notes', 'note', 'comment', 'remarques', 'ملاحظات'],
  tags: ['tags', 'tag', 'labels', 'étiquettes', 'etiquettes', 'الوسوم'],
};

const headerKey = (cell: string) => normalizeForCompare(cell.replace(/[_\-']/g, ' '));

/**
 * Guesses whether the first row is a header and which column holds which field.
 * Without a recognizable header, column 1 = term, column 2 = translation.
 */
export function guessMapping(rows: readonly string[][]): {
  hasHeader: boolean;
  mapping: ColumnMapping;
} {
  const first = rows[0] ?? [];
  const mapping: ColumnMapping = {};
  first.forEach((cell, index) => {
    const key = headerKey(cell);
    const field = IMPORT_FIELDS.find(
      (candidate) =>
        mapping[candidate] === undefined && HEADER_NAMES[candidate].map(headerKey).includes(key),
    );
    if (field) mapping[field] = index;
  });
  if (mapping.term !== undefined && mapping.translation !== undefined) {
    return { hasHeader: true, mapping };
  }
  return { hasHeader: false, mapping: { term: 0, translation: 1 } };
}

export type ImportItem = { input: CardInput; tags: string[]; line: number };
export type ImportError = { line: number; reason: 'missingTerm' | 'missingTranslation' };

const splitTags = (cell: string) =>
  cell
    .split(/[,;|]/)
    .map((tag) => tag.trim())
    .filter(Boolean);

/**
 * Turns parsed rows into card inputs. `line` is the 1-based line in the file (for messages).
 * Rows without a term or translation are reported, not imported.
 */
export function buildImport(
  rows: readonly string[][],
  mapping: ColumnMapping,
  hasHeader: boolean,
): { items: ImportItem[]; errors: ImportError[] } {
  const items: ImportItem[] = [];
  const errors: ImportError[] = [];
  const cell = (row: readonly string[], field: ImportField) =>
    mapping[field] === undefined ? '' : (row[mapping[field]!] ?? '').trim();

  rows.forEach((row, index) => {
    if (hasHeader && index === 0) return;
    const line = index + 1;
    const term = cell(row, 'term');
    const translation = cell(row, 'translation');
    if (!term) return errors.push({ line, reason: 'missingTerm' });
    if (!translation) return errors.push({ line, reason: 'missingTranslation' });
    items.push({
      line,
      input: {
        term,
        translation,
        transcription: cell(row, 'transcription') || null,
        example: cell(row, 'example') || null,
        exampleTranslation: cell(row, 'exampleTranslation') || null,
        notes: cell(row, 'notes') || null,
      },
      tags: splitTags(cell(row, 'tags')),
    });
  });
  return { items, errors };
}

export const EXPORT_HEADER = [
  'term',
  'translation',
  'transcription',
  'example',
  'example_translation',
  'notes',
  'tags',
] as const;

export type ExportCard = {
  term: string;
  translation: string;
  transcription: string | null;
  example: string | null;
  exampleTranslation: string | null;
  notes: string | null;
  tags: readonly string[];
};

/**
 * CSV with a header row, comma-separated, quoted as needed, with a UTF-8 BOM so spreadsheet apps
 * (Excel) open Arabic and accented text correctly.
 */
export function exportCsv(cards: readonly ExportCard[]): string {
  const body = Papa.unparse(
    {
      fields: [...EXPORT_HEADER],
      data: cards.map((card) => [
        card.term,
        card.translation,
        card.transcription ?? '',
        card.example ?? '',
        card.exampleTranslation ?? '',
        card.notes ?? '',
        card.tags.join(', '),
      ]),
    },
    { newline: '\n' },
  );
  return `﻿${body}\n`;
}

/** A file-system-safe name for an exported deck. */
export function exportFileName(deckName: string): string {
  const base = deckName
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${base || 'deck'}.csv`;
}
