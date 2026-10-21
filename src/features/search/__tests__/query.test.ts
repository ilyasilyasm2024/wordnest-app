import { fixedNow } from '@/test-utils';

import { filterCards, matchesQuery, overallStatus, type SearchableCard } from '../query';

const DAY = 86_400_000;
type P = SearchableCard['progress'][number];
const p = (state: P['state'], intervalDays = 0, easeFactor = 2.5, dueOffsetDays = 0): P => ({
  state,
  intervalDays,
  easeFactor,
  dueAt: fixedNow(dueOffsetDays * DAY),
});

let order = 0;
const card = (term: string, extra: Partial<SearchableCard> = {}): SearchableCard => ({
  id: term,
  deckId: 'd',
  term,
  translation: `${term}-t`,
  transcription: null,
  isFavorite: false,
  example: null,
  exampleTranslation: null,
  notes: null,
  imageUri: null,
  createdAt: fixedNow(),
  updatedAt: fixedNow(),
  deletedAt: null,
  progress: [p('new')],
  tagIds: [],
  order: ++order,
  ...extra,
});

describe('matchesQuery', () => {
  const c = card('apple', {
    translation: 'pomme',
    example: 'I eat an apple',
    exampleTranslation: 'Je mange une pomme',
    notes: 'fruit',
    transcription: '/ˈæp.əl/',
  });

  it.each(['APP', 'pom', 'eat an', 'mange', 'fruit', 'æp', ''])('finds %j', (q) => {
    expect(matchesQuery(c, q)).toBe(true);
  });

  it('ignores accents and Arabic tashkeel, and rejects non-matches', () => {
    expect(matchesQuery(card('café'), 'cafe')).toBe(true);
    expect(matchesQuery(card('x', { translation: 'كِتَاب' }), 'كتاب')).toBe(true);
    expect(matchesQuery(c, 'banana')).toBe(false);
  });
});

describe('overallStatus', () => {
  it.each<[P[], string]>([
    [[], 'new'],
    [[p('new')], 'new'],
    [[p('learning')], 'learning'],
    [[p('review', 20)], 'learning'],
    [[p('review', 21)], 'mastered'],
    [[p('review', 30), p('new')], 'learning'],
    [[p('review', 30), p('review', 25)], 'mastered'],
    [[p('review', 30), p('relearning')], 'learning'],
  ])('%j → %s', (progress, expected) => {
    expect(overallStatus(progress)).toBe(expected);
  });
});

describe('filterCards', () => {
  const cards = [
    card('banana', {
      createdAt: fixedNow(1),
      progress: [p('review', 30, 2.6, 5)],
      tagIds: ['fruit'],
    }),
    card('Apple', { createdAt: fixedNow(2), progress: [p('learning', 0, 1.8, 1)] }),
    card('cherry', { createdAt: fixedNow(3), progress: [p('new', 0, 2.5, 0)], tagIds: ['fruit'] }),
  ];
  const ids = (list: SearchableCard[]) => list.map((c) => c.term);

  it('sorts newest first by default, A–Z case-insensitively, by due date, or hardest first', () => {
    expect(ids(filterCards(cards, {}))).toEqual(['cherry', 'Apple', 'banana']);
    expect(ids(filterCards(cards, { sort: 'az' }))).toEqual(['Apple', 'banana', 'cherry']);
    expect(ids(filterCards(cards, { sort: 'due' }))).toEqual(['cherry', 'Apple', 'banana']);
    expect(ids(filterCards(cards, { sort: 'hardest' }))).toEqual(['Apple', 'cherry', 'banana']);
  });

  it('filters by status, tag and text together', () => {
    expect(ids(filterCards(cards, { status: 'mastered' }))).toEqual(['banana']);
    expect(ids(filterCards(cards, { tagId: 'fruit' }))).toEqual(['cherry', 'banana']);
    expect(ids(filterCards(cards, { tagId: 'fruit', query: 'cher' }))).toEqual(['cherry']);
    expect(filterCards(cards, { status: 'new', query: 'zzz' })).toEqual([]);
  });

  it('does not mutate its input', () => {
    const before = cards.map((c) => c.term);
    filterCards(cards, { sort: 'az' });
    expect(cards.map((c) => c.term)).toEqual(before);
  });
});
