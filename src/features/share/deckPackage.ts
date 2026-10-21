/**
 * A deck as a shareable file (`.wordnest.json`) — pure serialize / parse. Progress, history and
 * images are not included: the recipient starts the words fresh.
 */
import type { ExportCard } from '@/features/import-export/csv';

export const PACKAGE_FORMAT = 'wordnest-deck';
export const PACKAGE_VERSION = 1;
export const PACKAGE_EXTENSION = '.wordnest.json';
export const MAX_PACKAGE_CARDS = 5000;

export type PackageDeck = {
  name: string;
  description: string | null;
  sourceLang: string;
  targetLang: string;
  color: string | null;
  studyDirection: 'forward' | 'reverse' | 'both';
};

export type DeckPackage = {
  format: typeof PACKAGE_FORMAT;
  version: number;
  exportedAt: string;
  deck: PackageDeck;
  cards: ExportCard[];
};

export type PackageError = 'notWordNest' | 'newerVersion' | 'invalid';

export function serializeDeckPackage(
  deck: PackageDeck,
  cards: readonly ExportCard[],
  exportedAt: Date,
): string {
  const pkg: DeckPackage = {
    format: PACKAGE_FORMAT,
    version: PACKAGE_VERSION,
    exportedAt: exportedAt.toISOString(),
    deck,
    cards: cards.map((card) => ({ ...card, tags: [...card.tags] })),
  };
  return JSON.stringify(pkg);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const str = (value: unknown, max: number) =>
  typeof value === 'string' && value.trim() && value.length <= max ? value.trim() : null;
const optional = (value: unknown, max: number) =>
  value === null || value === undefined
    ? null
    : typeof value === 'string'
      ? value.slice(0, max)
      : null;
const DIRECTIONS = ['forward', 'reverse', 'both'] as const;

/** Reads a package from file text or a parsed object. Unknown future versions are refused. */
export function parseDeckPackage(
  input: string | unknown,
): { ok: true; value: DeckPackage } | { ok: false; error: PackageError } {
  let data: unknown = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch {
      return { ok: false, error: 'notWordNest' };
    }
  }
  if (!isRecord(data) || data.format !== PACKAGE_FORMAT) return { ok: false, error: 'notWordNest' };
  if (typeof data.version !== 'number' || !Number.isInteger(data.version) || data.version < 1) {
    return { ok: false, error: 'invalid' };
  }
  if (data.version > PACKAGE_VERSION) return { ok: false, error: 'newerVersion' };

  const deck = data.deck;
  if (!isRecord(deck)) return { ok: false, error: 'invalid' };
  const name = str(deck.name, 60);
  const sourceLang = str(deck.sourceLang, 10);
  const targetLang = str(deck.targetLang, 10);
  if (!name || !sourceLang || !targetLang) return { ok: false, error: 'invalid' };
  if (!Array.isArray(data.cards) || data.cards.length > MAX_PACKAGE_CARDS) {
    return { ok: false, error: 'invalid' };
  }
  const cards: ExportCard[] = data.cards
    .filter(isRecord)
    .map((card) => ({
      term: str(card.term, 200) ?? '',
      translation: str(card.translation, 200) ?? '',
      transcription: optional(card.transcription, 200),
      example: optional(card.example, 500),
      exampleTranslation: optional(card.exampleTranslation, 500),
      notes: optional(card.notes, 500),
      tags: Array.isArray(card.tags)
        ? card.tags.filter((tag): tag is string => typeof tag === 'string' && tag.trim() !== '')
        : [],
    }))
    .filter((card) => card.term && card.translation);

  return {
    ok: true,
    value: {
      format: PACKAGE_FORMAT,
      version: data.version,
      exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
      deck: {
        name,
        description: optional(deck.description, 500),
        sourceLang,
        targetLang,
        color: optional(deck.color, 20),
        studyDirection: DIRECTIONS.find((d) => d === deck.studyDirection) ?? 'forward',
      },
      cards,
    },
  };
}

/** `my-deck.wordnest.json` from a deck name. */
export function packageFileName(deckName: string): string {
  const base = deckName
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${base || 'deck'}${PACKAGE_EXTENSION}`;
}
