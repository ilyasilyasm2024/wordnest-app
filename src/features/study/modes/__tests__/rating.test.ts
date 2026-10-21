import { RATING_CEILING, RATING_THRESHOLDS, toRating, type AnswerResult } from '../rating';

const base = { correct: true, timeMs: 5_000 } as const;

describe('toRating', () => {
  it.each(Object.keys(RATING_THRESHOLDS) as AnswerResult['mode'][])(
    '%s: wrong → again, whatever the time or hints',
    (mode) => {
      expect(toRating({ mode, correct: false, timeMs: 100 })).toBe('again');
      expect(toRating({ mode, correct: false, usedHint: true, timeMs: 100_000 })).toBe('again');
    },
  );

  it.each(Object.keys(RATING_THRESHOLDS) as AnswerResult['mode'][])(
    '%s: hint or typo → hard even when fast',
    (mode) => {
      expect(toRating({ mode, ...base, usedHint: true, timeMs: 1 })).toBe('hard');
      expect(toRating({ mode, ...base, almost: true, timeMs: 1 })).toBe('hard');
    },
  );

  it.each(
    Object.entries(RATING_THRESHOLDS) as [AnswerResult['mode'], { fast: number; slow: number }][],
  )('%s: fast → easy (or the mode ceiling), normal → good, slow → hard', (mode, t) => {
    expect(toRating({ mode, correct: true, timeMs: t.fast - 1 })).toBe(
      mode === 'choice' ? 'good' : 'easy',
    );
    expect(toRating({ mode, correct: true, timeMs: t.fast })).toBe('good');
    expect(toRating({ mode, correct: true, timeMs: t.slow })).toBe('good');
    expect(toRating({ mode, correct: true, timeMs: t.slow + 1 })).toBe('hard');
  });

  it('gives writing more time than choosing', () => {
    expect(toRating({ mode: 'choice', correct: true, timeMs: 5_000 })).toBe('good');
    expect(toRating({ mode: 'write', correct: true, timeMs: 5_000 })).toBe('easy');
  });

  it('never rates multiple choice Easy (recognition is easier than recall)', () => {
    expect(RATING_CEILING.choice).toBe('good');
    expect(toRating({ mode: 'choice', correct: true, timeMs: 1 })).toBe('good');
  });
});
