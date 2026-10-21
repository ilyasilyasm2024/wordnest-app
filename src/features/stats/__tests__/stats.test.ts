import type { Rating } from '@/db/schema';
import type { TimeZoneOffset } from '@/features/streak/streak';

import {
  accuracy,
  accuracyByDeck,
  cardStatus,
  forecast,
  heatmap,
  lastDays,
  reviewsPerDay,
  statusTotals,
  type ReviewRow,
} from '../stats';

const UTC: TimeZoneOffset = () => 0;
const now = new Date('2026-05-10T12:00:00Z');
const review = (at: string, rating: Rating = 'good', deckId = 'd1'): ReviewRow => ({
  reviewedAt: new Date(at),
  rating,
  deckId,
});

describe('status totals', () => {
  it.each([
    [[{ state: 'new', intervalDays: 0 }], 'new'],
    [[{ state: 'learning', intervalDays: 0 }], 'learning'],
    [[{ state: 'review', intervalDays: 20 }], 'learning'],
    [[{ state: 'review', intervalDays: 21 }], 'mastered'],
    [[{ state: 'relearning', intervalDays: 30 }], 'learning'],
    [
      [
        { state: 'review', intervalDays: 40 },
        { state: 'new', intervalDays: 0 },
      ],
      'learning',
    ],
    [
      [
        { state: 'review', intervalDays: 40 },
        { state: 'review', intervalDays: 25 },
      ],
      'mastered',
    ],
  ] as const)('%j → %s', (rows, status) => {
    expect(cardStatus(rows)).toBe(status);
  });

  it('counts each word once, whatever its directions', () => {
    expect(
      statusTotals([
        { cardId: 'a', state: 'new', intervalDays: 0 },
        { cardId: 'b', state: 'review', intervalDays: 30 },
        { cardId: 'b', state: 'review', intervalDays: 22 },
        { cardId: 'c', state: 'learning', intervalDays: 0 },
        { cardId: 'c', state: 'new', intervalDays: 0 },
      ]),
    ).toEqual({ total: 3, new: 1, learning: 1, mastered: 1 });
    expect(statusTotals([])).toEqual({ total: 0, new: 0, learning: 0, mastered: 0 });
  });
});

describe('accuracy', () => {
  it('is the share of Good and Easy answers', () => {
    const list = [
      review('2026-05-10', 'good'),
      review('2026-05-10', 'easy'),
      review('2026-05-10', 'hard'),
    ];
    expect(accuracy([...list, review('2026-05-10', 'again')])).toEqual({
      total: 4,
      correct: 2,
      percent: 50,
    });
    expect(accuracy(list).percent).toBe(67);
    expect(accuracy([]).percent).toBeNull();
  });

  it('per deck', () => {
    const byDeck = accuracyByDeck([
      review('2026-05-10', 'good', 'a'),
      review('2026-05-10', 'again', 'a'),
      review('2026-05-10', 'easy', 'b'),
    ]);
    expect(byDeck.get('a')?.percent).toBe(50);
    expect(byDeck.get('b')?.percent).toBe(100);
    expect(byDeck.has('c')).toBe(false);
  });
});

describe('activity', () => {
  it('lists the last days, oldest first', () => {
    expect(lastDays(now, 3, UTC)).toEqual(['2026-05-08', '2026-05-09', '2026-05-10']);
  });

  it('counts answers and accuracy per day (golden)', () => {
    const reviews = [
      review('2026-05-08T09:00:00Z', 'again'),
      review('2026-05-08T10:00:00Z', 'good'),
      review('2026-05-10T08:00:00Z', 'easy'),
      review('2026-04-01T08:00:00Z', 'easy'), // outside the window
    ];
    expect(reviewsPerDay(reviews, now, 3, UTC)).toEqual([
      { day: '2026-05-08', count: 2, accuracy: 50 },
      { day: '2026-05-09', count: 0, accuracy: null },
      { day: '2026-05-10', count: 1, accuracy: 100 },
    ]);
    expect(reviewsPerDay([], now, 30, UTC)).toHaveLength(30);
  });

  it('heatmap: weeks of 7 days ending today, levels by quarter of the busiest day', () => {
    const reviews = [
      ...Array.from({ length: 8 }, () => review('2026-05-10T08:00:00Z')),
      ...Array.from({ length: 2 }, () => review('2026-05-09T08:00:00Z')),
      review('2026-05-04T08:00:00Z'),
      ...Array.from({ length: 5 }, () => review('2026-05-03T08:00:00Z')),
    ];
    const weeks = heatmap(reviews, now, 2, UTC);
    expect(weeks.map((week) => week.map((cell) => cell.level))).toEqual([
      [0, 0, 0, 0, 0, 0, 3], // 27 Apr → 3 May (5/8 → level 3)
      [1, 0, 0, 0, 0, 1, 4], // 4 May → 10 May (1/8 → 1, 2/8 → 1, 8/8 → 4)
    ]);
    expect(weeks[1][6]).toEqual({ day: '2026-05-10', count: 8, level: 4 });
    expect(heatmap([], now, 13, UTC).flat()).toHaveLength(91);
    expect(
      heatmap([], now, 13, UTC)
        .flat()
        .every((cell) => cell.level === 0),
    ).toBe(true);
  });
});

describe('forecast', () => {
  it('buckets due reviews per day, overdue ones today, and ignores later ones', () => {
    const due = [
      new Date('2026-05-01T08:00:00Z'), // overdue
      new Date('2026-05-10T11:00:00Z'), // due earlier today
      new Date('2026-05-10T20:00:00Z'), // later today
      new Date('2026-05-11T08:00:00Z'),
      new Date('2026-05-12T23:00:00Z'),
      new Date('2026-06-30T08:00:00Z'), // after the window
    ];
    expect(forecast(due, now, 3, UTC)).toEqual([
      { day: '2026-05-10', count: 3 },
      { day: '2026-05-11', count: 1 },
      { day: '2026-05-12', count: 1 },
    ]);
  });

  it('follows the local day', () => {
    const tokyo: TimeZoneOffset = () => -9 * 60;
    // 20:00 UTC on the 10th is already the 11th in Tokyo.
    expect(forecast([new Date('2026-05-10T20:00:00Z')], now, 2, tokyo)).toEqual([
      { day: '2026-05-10', count: 0 },
      { day: '2026-05-11', count: 1 },
    ]);
  });
});
