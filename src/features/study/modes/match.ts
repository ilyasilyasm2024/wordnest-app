import type { Rating } from '@/db/schema';
import { shuffle, type Rng } from '@/lib/random';
import { normalizeForCompare } from '@/lib/text';

import { toRating } from './rating';

export const MATCH_BOARD_MAX = 6;
export const MATCH_BOARD_MIN = 4;

export type MatchPair = {
  /** Identity of the pair (the queue item's progress id; unique even with both directions). */
  key: string;
  prompt: string;
  answer: string;
  /** Filler pairs (taken from the pool to fill a small board) are not rated. */
  scored: boolean;
};

export type MatchTile = { id: string; key: string; text: string };

export type MatchState = {
  pairs: readonly MatchPair[];
  left: readonly MatchTile[];
  right: readonly MatchTile[];
  selectedLeft: string | null;
  selectedRight: string | null;
  /** Tile ids already matched. */
  matched: readonly string[];
  /** The last wrong pair (shown in red until the next selection). */
  mismatch: readonly [string, string] | null;
  mistakes: Readonly<Record<string, number>>;
};

export type MatchAction = { type: 'select'; side: 'left' | 'right'; tileId: string };

export function createMatchBoard(pairs: readonly MatchPair[], rng: Rng): MatchState {
  return {
    pairs,
    left: shuffle(
      pairs.map((pair) => ({ id: `L-${pair.key}`, key: pair.key, text: pair.prompt })),
      rng,
    ),
    right: shuffle(
      pairs.map((pair) => ({ id: `R-${pair.key}`, key: pair.key, text: pair.answer })),
      rng,
    ),
    selectedLeft: null,
    selectedRight: null,
    matched: [],
    mismatch: null,
    mistakes: {},
  };
}

const isMatched = (state: MatchState, tileId: string) => state.matched.includes(tileId);

/**
 * Select tiles; when one tile of each side is selected they are checked. A right tile matches if
 * its text is the left card's answer (so two cards sharing a translation can't trap the user).
 * A wrong pair counts a mistake for both cards involved.
 */
export function matchReducer(state: MatchState, action: MatchAction): MatchState {
  if (isMatched(state, action.tileId)) return state;
  const selected =
    action.side === 'left'
      ? {
          ...state,
          mismatch: null,
          selectedLeft: state.selectedLeft === action.tileId ? null : action.tileId,
        }
      : {
          ...state,
          mismatch: null,
          selectedRight: state.selectedRight === action.tileId ? null : action.tileId,
        };
  const { selectedLeft, selectedRight } = selected;
  if (!selectedLeft || !selectedRight) return selected;

  const left = state.left.find((tile) => tile.id === selectedLeft)!;
  const right = state.right.find((tile) => tile.id === selectedRight)!;
  const expected = state.pairs.find((pair) => pair.key === left.key)!.answer;
  const cleared = { ...selected, selectedLeft: null, selectedRight: null };

  if (normalizeForCompare(right.text) === normalizeForCompare(expected)) {
    return { ...cleared, matched: [...state.matched, left.id, right.id] };
  }
  const bump = (mistakes: Record<string, number>, key: string) => ({
    ...mistakes,
    [key]: (mistakes[key] ?? 0) + 1,
  });
  const mistakes =
    left.key === right.key
      ? bump(state.mistakes, left.key)
      : bump(bump(state.mistakes, left.key), right.key);
  return { ...cleared, mismatch: [left.id, right.id], mistakes };
}

export function isBoardComplete(state: MatchState): boolean {
  return state.matched.length === state.left.length + state.right.length;
}

/**
 * Ratings for the scored cards of a finished board: no mistake → good/easy by speed,
 * one mistake → hard, two or more → again.
 */
export function matchRatings(
  state: MatchState,
  elapsedMs: number,
): { key: string; rating: Rating }[] {
  const scored = state.pairs.filter((pair) => pair.scored);
  const perCardMs = scored.length > 0 ? elapsedMs / scored.length : 0;
  return scored.map((pair) => {
    const mistakes = state.mistakes[pair.key] ?? 0;
    return {
      key: pair.key,
      rating: toRating({
        mode: 'match',
        correct: mistakes < 2,
        almost: mistakes === 1,
        timeMs: perCardMs,
      }),
    };
  });
}
