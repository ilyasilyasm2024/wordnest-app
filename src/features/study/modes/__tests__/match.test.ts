import { seededRng } from '@/test-utils';

import {
  createMatchBoard,
  isBoardComplete,
  matchRatings,
  matchReducer,
  type MatchPair,
  type MatchState,
} from '../match';

const pair = (key: string, prompt: string, answer: string, scored = true): MatchPair => ({
  key,
  prompt,
  answer,
  scored,
});
const PAIRS = [pair('a', 'apple', 'pomme'), pair('b', 'pear', 'poire'), pair('c', 'plum', 'prune')];

const board = () => createMatchBoard(PAIRS, seededRng(1));
const leftOf = (s: MatchState, key: string) => s.left.find((t) => t.key === key)!.id;
const rightOf = (s: MatchState, key: string) => s.right.find((t) => t.key === key)!.id;
const select = (s: MatchState, side: 'left' | 'right', tileId: string) =>
  matchReducer(s, { type: 'select', side, tileId });
const pairUp = (s: MatchState, leftKey: string, rightKey: string) =>
  select(select(s, 'left', leftOf(s, leftKey)), 'right', rightOf(s, rightKey));

describe('createMatchBoard', () => {
  it('puts prompts on the left and answers on the right, shuffled with the rng', () => {
    const s = board();
    expect(s.left.map((t) => t.text).sort()).toEqual(['apple', 'pear', 'plum']);
    expect(s.right.map((t) => t.text).sort()).toEqual(['poire', 'pomme', 'prune']);
    expect(createMatchBoard(PAIRS, seededRng(1))).toEqual(s);
    expect(isBoardComplete(s)).toBe(false);
  });
});

describe('matchReducer', () => {
  it('selecting toggles, and a correct pair is matched and cleared', () => {
    let s = select(board(), 'left', leftOf(board(), 'a'));
    expect(s.selectedLeft).toBe('L-a');
    expect(select(s, 'left', 'L-a').selectedLeft).toBeNull(); // toggle off
    s = select(s, 'right', 'R-a');
    expect(s.matched).toEqual(['L-a', 'R-a']);
    expect([s.selectedLeft, s.selectedRight]).toEqual([null, null]);
  });

  it('works in either order (right first)', () => {
    const s = select(select(board(), 'right', 'R-b'), 'left', 'L-b');
    expect(s.matched).toEqual(['L-b', 'R-b']);
  });

  it('a wrong pair counts a mistake for both cards and is flagged until the next selection', () => {
    let s = pairUp(board(), 'a', 'b');
    expect(s.matched).toEqual([]);
    expect(s.mismatch).toEqual(['L-a', 'R-b']);
    expect(s.mistakes).toEqual({ a: 1, b: 1 });
    s = select(s, 'left', 'L-c');
    expect(s.mismatch).toBeNull();
  });

  it('ignores taps on matched tiles', () => {
    const s = pairUp(board(), 'a', 'a');
    expect(select(s, 'left', 'L-a')).toBe(s);
  });

  it('accepts any tile showing the right answer (duplicate translations)', () => {
    const dupes = createMatchBoard(
      [pair('x', 'car', 'auto'), pair('y', 'automobile', 'auto')],
      seededRng(2),
    );
    const s = select(select(dupes, 'left', 'L-x'), 'right', 'R-y');
    expect(s.matched).toEqual(['L-x', 'R-y']);
  });

  it('is complete when every pair is matched', () => {
    let s = board();
    for (const key of ['a', 'b', 'c']) s = pairUp(s, key, key);
    expect(isBoardComplete(s)).toBe(true);
  });
});

describe('matchRatings', () => {
  it('no mistake → good (easy when fast), one → hard, two or more → again; fillers unrated', () => {
    let s = createMatchBoard([...PAIRS, pair('f', 'fig', 'figue', false)], seededRng(3));
    s = pairUp(s, 'a', 'b'); // a 1, b 1
    s = pairUp(s, 'a', 'c'); // a 2, c 1
    for (const key of ['a', 'b', 'c', 'f']) s = pairUp(s, key, key);
    expect(matchRatings(s, 60_000)).toEqual([
      { key: 'a', rating: 'again' },
      { key: 'b', rating: 'hard' },
      { key: 'c', rating: 'hard' },
    ]);
    let clean = board();
    for (const key of ['a', 'b', 'c']) clean = pairUp(clean, key, key);
    expect(matchRatings(clean, 3 * 10_000).map((r) => r.rating)).toEqual(['good', 'good', 'good']);
    expect(matchRatings(clean, 3 * 1_000).map((r) => r.rating)).toEqual(['easy', 'easy', 'easy']);
  });
});
