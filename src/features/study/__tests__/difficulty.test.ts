import { fixedNow } from '@/test-utils';

import {
  capForDifficulty,
  DEFAULT_DIFFICULTY_SETTINGS as D,
  difficultyLevel,
  isValidDifficultySettings,
  type DifficultySettings,
} from '../difficulty';
import { newSchedulingState, type Rating, type SchedulingState } from '../scheduler';

const DAY = 24 * 60 * 60 * 1000;
const now = fixedNow();
const times = (rating: Rating, n: number): Rating[] => Array.from({ length: n }, () => rating);

describe('difficultyLevel (defaults: 2 / 4 / 7 mistakes, drop after 3 correct in a row)', () => {
  it.each<[string, Rating[], number]>([
    ['no history', [], 0],
    ['only correct answers', times('good', 10), 0],
    ['1 mistake', ['again'], 0],
    ['2 mistakes → Medium', ['again', 'good', 'again'], 1],
    ['4 mistakes → Difficult', times('again', 4), 2],
    ['7 mistakes → Very difficult', times('again', 7), 3],
    ['mistakes far apart still count', ['again', ...times('good', 2), 'again'], 1],
  ])('%s', (_label, ratings, level) => {
    expect(difficultyLevel(ratings, D)).toBe(level);
  });

  it('drops one level after 3 correct answers in a row', () => {
    const difficult = times('again', 4);
    expect(difficultyLevel([...difficult, 'good', 'hard'], D)).toBe(2);
    expect(difficultyLevel([...difficult, 'good', 'hard', 'easy'], D)).toBe(1);
    expect(difficultyLevel([...difficult, ...times('good', 6)], D)).toBe(0);
  });

  it('a mistake resets the correct streak', () => {
    expect(
      difficultyLevel([...times('again', 2), 'good', 'good', 'again', 'good', 'good'], D),
    ).toBe(1);
  });

  it('after dropping, climbing back needs new mistakes from the lower threshold', () => {
    // Difficult (4) → 3 correct → Medium, mistakes restart at 2: two more mistakes → Difficult again.
    const base: Rating[] = [...times('again', 4), ...times('good', 3)];
    expect(difficultyLevel([...base, 'again'], D)).toBe(1);
    expect(difficultyLevel([...base, 'again', 'again'], D)).toBe(2);
  });

  it('follows custom settings', () => {
    const custom: DifficultySettings = {
      badges: [
        { mistakes: 1, maxDays: 10 },
        { mistakes: 2, maxDays: 5 },
        { mistakes: 3, maxDays: 2 },
      ],
      exitStreak: 1,
    };
    expect(difficultyLevel(['again'], custom)).toBe(1);
    expect(difficultyLevel(['again', 'again', 'again'], custom)).toBe(3);
    expect(difficultyLevel(['again', 'again', 'again', 'good'], custom)).toBe(2);
  });
});

describe('capForDifficulty', () => {
  const review = (intervalDays: number): SchedulingState => ({
    ...newSchedulingState(now),
    state: 'review',
    intervalDays,
    dueAt: new Date(now.getTime() + intervalDays * DAY),
  });

  it('leaves cards without a badge alone', () => {
    const next = review(30);
    expect(capForDifficulty(next, 0, D, now)).toBe(next);
  });

  it.each([
    [1, 7],
    [2, 3],
    [3, 1],
  ] as const)('level %i: never later than %i days', (level, days) => {
    const capped = capForDifficulty(review(30), level, D, now);
    expect(capped.dueAt).toEqual(new Date(now.getTime() + days * DAY));
    expect(capped.intervalDays).toBe(days);
  });

  it('keeps earlier due dates (learning steps, short intervals)', () => {
    const learning = {
      ...newSchedulingState(now),
      state: 'learning' as const,
      dueAt: new Date(now.getTime() + 600_000),
    };
    expect(capForDifficulty(learning, 3, D, now)).toBe(learning);
    const short = review(2);
    expect(capForDifficulty(short, 2, D, now)).toBe(short);
  });
});

describe('isValidDifficultySettings', () => {
  it('accepts the defaults', () => {
    expect(isValidDifficultySettings(D)).toBe(true);
  });

  it.each([
    ['not an object', 'x'],
    ['missing badges', { exitStreak: 3 }],
    ['wrong badge count', { ...D, badges: D.badges.slice(0, 2) }],
    [
      'thresholds not increasing',
      { ...D, badges: [D.badges[0], { mistakes: 2, maxDays: 3 }, D.badges[2]] },
    ],
    ['zero days', { ...D, badges: [{ mistakes: 2, maxDays: 0 }, D.badges[1], D.badges[2]] }],
    [
      'fractional mistakes',
      { ...D, badges: [{ mistakes: 1.5, maxDays: 7 }, D.badges[1], D.badges[2]] },
    ],
    ['streak 0', { ...D, exitStreak: 0 }],
  ])('rejects %s', (_label, value) => {
    expect(isValidDifficultySettings(value)).toBe(false);
  });
});
