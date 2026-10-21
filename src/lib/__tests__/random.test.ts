import { seededRng } from '@/test-utils';

import { shuffle } from '../random';

describe('shuffle', () => {
  const items = Array.from({ length: 20 }, (_, i) => i);

  it('returns a permutation without mutating the input', () => {
    const copy = [...items];
    const result = shuffle(items, seededRng(1));
    expect(items).toEqual(copy);
    expect([...result].sort((a, b) => a - b)).toEqual(items);
    expect(result).not.toEqual(items);
  });

  it('is deterministic for a seed', () => {
    expect(shuffle(items, seededRng(9))).toEqual(shuffle(items, seededRng(9)));
    expect(shuffle(items, seededRng(9))).not.toEqual(shuffle(items, seededRng(10)));
  });

  it('handles empty and single-item lists', () => {
    expect(shuffle([], seededRng(1))).toEqual([]);
    expect(shuffle(['a'], seededRng(1))).toEqual(['a']);
  });
});
