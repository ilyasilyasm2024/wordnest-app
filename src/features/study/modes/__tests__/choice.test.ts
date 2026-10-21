import { seededRng } from '@/test-utils';

import { buildChoiceOptions, CHOICE_OPTION_COUNT, pickDistractors } from '../choice';

const card = (id: string, text: string) => ({ id, text });
const target = card('t', 'pomme');
const pool = [
  target,
  card('a', 'poire'),
  card('b', 'prune'),
  card('c', 'cerise'),
  card('d', 'framboise sauvage des bois'),
  card('e', 'kiwi'),
  card('f', 'melon'),
];

describe('pickDistractors', () => {
  it('returns 3 wrong answers that never include the card or its translation', () => {
    for (let seed = 0; seed < 50; seed++) {
      const picked = pickDistractors(target, pool, seededRng(seed));
      expect(picked).toHaveLength(CHOICE_OPTION_COUNT - 1);
      expect(picked.map((p) => p.id)).not.toContain('t');
      expect(picked.map((p) => p.text)).not.toContain('pomme');
    }
  });

  it('skips cards whose translation equals the answer once normalized, and duplicates', () => {
    const tricky = [
      target,
      card('x', ' Pomme '),
      card('y', 'poire'),
      card('z', 'POIRE'),
      card('w', 'prune'),
    ];
    const picked = pickDistractors(target, tricky, seededRng(3));
    expect(picked.map((p) => p.text.trim().toLowerCase()).sort()).toEqual(['poire', 'prune']);
  });

  it('prefers translations of a similar length', () => {
    for (let seed = 0; seed < 30; seed++) {
      expect(pickDistractors(target, pool, seededRng(seed)).map((p) => p.id)).not.toContain('d');
    }
  });

  it('is deterministic for a seed and works with a tiny pool', () => {
    expect(pickDistractors(target, pool, seededRng(5))).toEqual(
      pickDistractors(target, pool, seededRng(5)),
    );
    expect(pickDistractors(target, [target, card('a', 'poire')], seededRng(1))).toEqual([
      card('a', 'poire'),
    ]);
    expect(pickDistractors(target, [target], seededRng(1))).toEqual([]);
  });
});

describe('buildChoiceOptions', () => {
  it('has exactly one correct option (the translation) among 4 distinct ones', () => {
    for (let seed = 0; seed < 30; seed++) {
      const options = buildChoiceOptions(target, pool, seededRng(seed));
      expect(options).toHaveLength(4);
      expect(options.filter((o) => o.correct)).toEqual([{ id: 't', text: 'pomme', correct: true }]);
      expect(new Set(options.map((o) => o.text)).size).toBe(4);
    }
  });

  it('places the correct answer at different positions across seeds', () => {
    const positions = new Set(
      Array.from({ length: 40 }, (_, seed) =>
        buildChoiceOptions(target, pool, seededRng(seed)).findIndex((o) => o.correct),
      ),
    );
    expect(positions.size).toBe(4);
  });
});
