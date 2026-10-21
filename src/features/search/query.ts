import type { Card } from '@/db/schema';
import { foldForSearch } from '@/lib/text';

import { cardStatus, type CardStatus } from '../study/scheduler/status';

export type SortOrder = 'newest' | 'az' | 'due' | 'hardest';
export const SORT_ORDERS: readonly SortOrder[] = ['newest', 'az', 'due', 'hardest'];

/** A card with what the list needs to filter and sort it. */
export type SearchableCard = Card & {
  /** Scheduling rows of the card's enabled directions. */
  progress: {
    state: 'new' | 'learning' | 'review' | 'relearning';
    intervalDays: number;
    easeFactor: number;
    dueAt: Date;
  }[];
  tagIds: readonly string[];
  /** Insertion order (SQLite rowid) — breaks ties between cards created in the same ms. */
  order: number;
};

export type CardFilters = {
  query?: string;
  status?: CardStatus;
  tagId?: string;
  sort?: SortOrder;
};

/**
 * Overall status: "new" while never studied in any direction, "mastered" when every studied
 * direction is mastered and none is new, otherwise "learning".
 */
export function overallStatus(progress: SearchableCard['progress']): CardStatus {
  if (progress.length === 0 || progress.every((p) => p.state === 'new')) return 'new';
  return progress.every((p) => cardStatus(p) === 'mastered') ? 'mastered' : 'learning';
}

const fields = (card: SearchableCard) =>
  [
    card.term,
    card.translation,
    card.example,
    card.exampleTranslation,
    card.notes,
    card.transcription,
  ]
    .filter((value): value is string => !!value)
    .map(foldForSearch);

export function matchesQuery(card: SearchableCard, query: string): boolean {
  const needle = foldForSearch(query);
  return !needle || fields(card).some((field) => field.includes(needle));
}

const minOf = (values: number[], fallback: number) =>
  values.length ? Math.min(...values) : fallback;

const comparators: Record<SortOrder, (a: SearchableCard, b: SearchableCard) => number> = {
  newest: (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.order - a.order,
  az: (a, b) =>
    a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }) || a.order - b.order,
  due: (a, b) =>
    minOf(
      a.progress.map((p) => p.dueAt.getTime()),
      Infinity,
    ) -
      minOf(
        b.progress.map((p) => p.dueAt.getTime()),
        Infinity,
      ) || a.order - b.order,
  hardest: (a, b) =>
    minOf(
      a.progress.map((p) => p.easeFactor),
      Infinity,
    ) -
      minOf(
        b.progress.map((p) => p.easeFactor),
        Infinity,
      ) || a.order - b.order,
};

/** Pure filter + sort used by the deck list and global search. */
export function filterCards(
  cards: readonly SearchableCard[],
  filters: CardFilters,
): SearchableCard[] {
  return cards
    .filter((card) => !filters.query || matchesQuery(card, filters.query))
    .filter((card) => !filters.status || overallStatus(card.progress) === filters.status)
    .filter((card) => !filters.tagId || card.tagIds.includes(filters.tagId))
    .sort(comparators[filters.sort ?? 'newest']);
}
