import { seededRng } from '../rng';

const take = (rng: () => number, n: number) => Array.from({ length: n }, rng);

describe('seededRng', () => {
  it('produces the same sequence for the same seed', () => {
    expect(take(seededRng(42), 20)).toEqual(take(seededRng(42), 20));
  });

  it('produces different sequences for different seeds', () => {
    expect(take(seededRng(1), 5)).not.toEqual(take(seededRng(2), 5));
  });

  it('returns floats in [0, 1)', () => {
    for (const value of take(seededRng(7), 1000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
