import { useCallback, useMemo, useState } from 'react';

import { notifyChanged, useDb, useDbQuery, type AppDatabase } from '@/db';
import type { StudyMode } from '@/db/schema';
import { getCard } from '@/features/cards/repository';
import { getDeck } from '@/features/decks/repository';
import { getSetting, setSetting } from '@/features/settings/repository';
import { now } from '@/lib/time';

import { capForDifficulty, difficultyLevel, type DifficultyLevel } from './difficulty';
import {
  getCardNextDue,
  getCardRatings,
  getDifficultyLevels,
  getNextDueByDeck,
  getPracticeItems,
  markMastered,
  getSchedulingState,
  getStudyCountsByDeck,
  getStudyOutlook,
  getStudyQueue,
  getTotalStudyCounts,
  saveReview,
  type StudyScope,
} from './repository';
import { DEFAULT_MODE } from './modes/registry';
import { leitnerTestUnitsEnabled } from './leitnerUnits';
import { effectiveLeitnerUnit, leitnerIntervalsInDays } from './scheduler/leitner';
import {
  previewIntervals,
  previewLeitner,
  schedule,
  scheduleLeitner,
  type Rating,
  type SchedulingState,
} from './scheduler';
import {
  answerCurrent,
  answerItem,
  createSession,
  currentItem,
  isFinished,
  remainingCounts,
  summarize,
  type QueueItem,
  type StudySession,
} from './session';

const STUDY_TABLES = ['cards', 'card_progress', 'decks', 'review_logs', 'card_tags'] as const;

/** Words in a practice session, and how soon a missed one comes back in it. */
export const PRACTICE_SIZE = 20;
/** Upper bound for a friendly review of one difficulty badge. */
const PRACTICE_MAX = 200;
/** With SM-2, a word marked as mastered waits at least this long (the "mastered" threshold is 21 days). */
const MASTERED_MIN_DAYS = 60;
const PRACTICE_RETRY_MS = 60_000;

/**
 * Number of cards a study session would contain at `at` (for the "Study" button).
 * Pass `useFocusNow()` so the count refreshes when the screen regains focus.
 */
export function useStudyCount(scope: StudyScope, at: Date) {
  const { deckId, tagId, only } = scope;
  const query = useCallback(
    (db: AppDatabase) => getStudyQueue(db, { deckId, tagId, only }, at).length,
    [deckId, tagId, only, at],
  );
  return useDbQuery(STUDY_TABLES, query);
}

/** When each deck's next review comes (decks with nothing scheduled later are absent). */
export function useNextDueByDeck(at: Date) {
  const query = useCallback((db: AppDatabase) => getNextDueByDeck(db, at), [at]);
  return useDbQuery(STUDY_TABLES, query);
}

/** How many words have each difficulty badge (1 Medium, 2 Difficult, 3 Very difficult). */
export function useDifficultyCounts(deckId?: string) {
  const query = useCallback(
    (db: AppDatabase) => {
      const counts: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
      for (const level of getDifficultyLevels(db, getSetting(db, 'difficulty'), deckId).values()) {
        if (level > 0) counts[level as 1 | 2 | 3] += 1;
      }
      return counts;
    },
    [deckId],
  );
  return useDbQuery([...STUDY_TABLES, 'settings'], query);
}

/** Due / new counts per deck id at `at`. */
export function useStudyCountsByDeck(at: Date) {
  const query = useCallback((db: AppDatabase) => getStudyCountsByDeck(db, at), [at]);
  return useDbQuery(STUDY_TABLES, query);
}

/** Total cards, next due date and new cards waiting for tomorrow, at `at`. */
export function useStudyOutlook(at: Date) {
  const query = useCallback((db: AppDatabase) => getStudyOutlook(db, at), [at]);
  return useDbQuery(STUDY_TABLES, query);
}

/** Difficulty level of each card with a badge (one deck, or all decks). */
export function useDifficultyLevels(deckId?: string) {
  const query = useCallback(
    (db: AppDatabase) => getDifficultyLevels(db, getSetting(db, 'difficulty'), deckId),
    [deckId],
  );
  return useDbQuery(['review_logs', 'cards', 'decks', 'settings'], query);
}

/** Due / new counts over all decks at `at`. */
export function useTotalStudyCounts(at: Date) {
  const query = useCallback((db: AppDatabase) => getTotalStudyCounts(db, at), [at]);
  return useDbQuery(STUDY_TABLES, query);
}

/** The last study mode chosen for a scope key (deck id or ALL_DECKS_SCOPE), and a setter. */
export function useLastStudyMode(scopeKey: string) {
  const db = useDb();
  const modes = useDbQuery(['settings'], readLastStudyModes);
  return useMemo(
    () => ({
      mode: modes[scopeKey] ?? DEFAULT_MODE,
      setMode(mode: StudyMode) {
        setSetting(db, 'lastStudyModes', { ...readLastStudyModes(db), [scopeKey]: mode }, now());
        notifyChanged('settings');
      },
    }),
    [db, modes, scopeKey],
  );
}

function readLastStudyModes(db: AppDatabase) {
  return getSetting(db, 'lastStudyModes');
}

/**
 * A study session in a given mode. The queue is built once when the screen opens; every answer is
 * saved immediately (leaving mid-session loses nothing).
 *
 * `practice`: review words now even if they aren't due (soonest first). Answers don't change the
 * schedule and aren't logged; a missed word comes back once in the session.
 */
export function useStudySession(
  scope: StudyScope,
  mode: StudyMode = DEFAULT_MODE,
  options: { practice?: boolean; level?: DifficultyLevel; all?: boolean } = {},
) {
  const db = useDb();
  const practice = options.practice === true || options.level !== undefined;
  const [session, setSession] = useState<StudySession>(() => {
    if (!practice) return createSession(getStudyQueue(db, scope, now()), now());
    // Friendly review of the words with one difficulty badge (all of them), or a plain practice.
    const levelCards = options.level
      ? [...getDifficultyLevels(db, getSetting(db, 'difficulty'), scope.deckId)]
          .filter(([, level]) => level === options.level)
          .map(([cardId]) => cardId)
      : undefined;
    return createSession(
      getPracticeItems(
        db,
        scope,
        levelCards || options.all ? PRACTICE_MAX : PRACTICE_SIZE,
        levelCards,
      ),
      now(),
    );
  });
  const memorization = getSetting(db, 'memorization');
  const leitnerDays = leitnerIntervalsInDays(
    memorization.leitnerDays,
    effectiveLeitnerUnit(memorization.leitnerUnit, leitnerTestUnitsEnabled()),
  );
  const [shownAt, setShownAt] = useState(() => now());
  /** Words whose last answer in this round was "again" (offered again at the end of the round). */
  const [forgotten, setForgotten] = useState<readonly QueueItem[]>([]);
  const [round, setRound] = useState(1);

  const item = currentItem(session);
  const card = item ? getCard(db, item.cardId) : undefined;
  const deck = card ? getDeck(db, card.deckId) : undefined;
  const scheduling = item ? getSchedulingState(db, item.progressId) : undefined;
  const intervals = scheduling
    ? memorization.method === 'leitner'
      ? previewLeitner(scheduling, now(), leitnerDays)
      : previewIntervals(scheduling, now())
    : undefined;

  const leitner = memorization.method === 'leitner' && !practice;
  /** With Leitner each word is shown once per round (no in-session repeats). */
  const inSessionDelay = (delay: number) => (leitner ? Number.MAX_SAFE_INTEGER : delay);
  const trackForgotten = (answered: { item: QueueItem; rating: Rating }[]) =>
    setForgotten((current) => {
      let next = [...current];
      for (const { item: answeredItem, rating } of answered) {
        next = next.filter((other) => other.progressId !== answeredItem.progressId);
        if (rating === 'again') next.push(answeredItem);
      }
      return next;
    });

  /** Schedules and saves one answer; returns the delay until that card's next review. */
  const record = (
    target: QueueItem,
    state: SchedulingState,
    rating: Rating,
    answeredAt: Date,
    durationMs: number,
  ) => {
    if (practice) return rating === 'again' ? PRACTICE_RETRY_MS : Number.MAX_SAFE_INTEGER;
    const result =
      memorization.method === 'leitner'
        ? scheduleLeitner(state, rating, answeredAt, leitnerDays)
        : schedule(state, rating, answeredAt, Math.random);
    // SM-2 decides; a difficulty badge only limits how far away the next review can be.
    const settings = getSetting(db, 'difficulty');
    const level = difficultyLevel([...getCardRatings(db, target.cardId), rating], settings);
    // Leitner: the user's box intervals decide (badges still show the hard words).
    const next =
      memorization.method === 'leitner'
        ? result.progress
        : capForDifficulty(result.progress, level, settings, answeredAt);
    saveReview(db, {
      progressId: target.progressId,
      cardId: target.cardId,
      direction: target.direction,
      next,
      mode,
      rating,
      reviewedAt: answeredAt,
      prevIntervalDays: result.log.prevIntervalDays,
      newIntervalDays: next.intervalDays,
      durationMs,
    });
    return next.dueAt.getTime() - answeredAt.getTime();
  };

  const answer = (rating: Rating) => {
    if (!item || !scheduling) return;
    const answeredAt = now();
    const delay = record(
      item,
      scheduling,
      rating,
      answeredAt,
      Math.max(0, answeredAt.getTime() - shownAt.getTime()),
    );
    notifyChanged('card_progress', 'review_logs');
    trackForgotten([{ item, rating }]);
    setSession((current) => answerCurrent(current, rating, inSessionDelay(delay)));
    setShownAt(now());
  };

  /** The next `count` queued cards with their data (for multi-card modes like Match). */
  const upcoming = (count: number) =>
    session.queue.slice(0, count).flatMap((queued) => {
      const queuedCard = getCard(db, queued.cardId);
      const queuedDeck = queuedCard ? getDeck(db, queuedCard.deckId) : undefined;
      return queuedCard && queuedDeck ? [{ item: queued, card: queuedCard, deck: queuedDeck }] : [];
    });

  /** Saves several answers at once (a finished Match board), in the given order. */
  const answerBatch = (results: { progressId: string; rating: Rating }[], durationMs: number) => {
    const answeredAt = now();
    const perCard = results.length > 0 ? Math.round(durationMs / results.length) : 0;
    let next = session;
    for (const { progressId, rating } of results) {
      const target = session.queue.find((queued) => queued.progressId === progressId);
      const state = getSchedulingState(db, progressId);
      if (!target || !state) continue;
      const delay = record(target, state, rating, answeredAt, perCard);
      next = answerItem(next, progressId, rating, inSessionDelay(delay));
      trackForgotten([{ item: target, rating }]);
    }
    notifyChanged('card_progress', 'review_logs');
    setSession(next);
    setShownAt(now());
  };

  const remaining = remainingCounts(session);
  const left = remaining.new + remaining.review;

  /**
   * Marks the current word as mastered (box 7 / long interval) and takes it out of the session.
   * Works in practice too: it's an explicit choice of the user.
   */
  const masterCurrent = () => {
    if (!item) return;
    const masteredDays = Math.max(MASTERED_MIN_DAYS, leitnerDays[leitnerDays.length - 1]);
    markMastered(
      db,
      item.cardId,
      memorization.method === 'leitner' ? leitnerDays[6] : masteredDays,
      now(),
    );
    notifyChanged('card_progress');
    setForgotten((current) => current.filter((other) => other.cardId !== item.cardId));
    setSession((current) => ({
      ...current,
      queue: current.queue.filter((queued) => queued.cardId !== item.cardId),
    }));
    setShownAt(now());
  };

  /** Starts another round with the words forgotten in this one. */
  const retryForgotten = () => {
    setSession(createSession(forgotten, now()));
    setForgotten([]);
    setRound((current) => current + 1);
    setShownAt(now());
  };

  return {
    item,
    card,
    /** Share of this round done, 0–1. */
    progress: session.answers + left === 0 ? 0 : session.answers / (session.answers + left),
    round,
    forgottenCount: forgotten.length,
    retryForgotten,
    masterCurrent,
    /** Box-7 interval in days, for the confirmation text. */
    masteredInDays:
      memorization.method === 'leitner'
        ? leitnerDays[6]
        : Math.max(MASTERED_MIN_DAYS, leitnerDays[6]),
    /** The current card's deck (languages for prompts and speech). */
    deck,
    intervals,
    remaining,
    /** Answers given so far (changes after every answer — used to reset per-card UI). */
    answers: session.answers,
    finished: isFinished(session),
    /** True when the session never had anything to study. */
    empty: session.answers === 0 && isFinished(session),
    upcoming,
    answerBatch,
    summary: () => summarize(session, now()),
    /** Words missed in this session, with their badge and next review (for the summary). */
    missedWords: () => {
      const levels = getDifficultyLevels(db, getSetting(db, 'difficulty'), scope.deckId);
      return summarize(session, now()).missed.flatMap(({ cardId, mistakes }) => {
        const missedCard = getCard(db, cardId);
        if (!missedCard) return [];
        return [
          {
            card: missedCard,
            mistakes,
            level: (levels.get(cardId) ?? 0) as DifficultyLevel,
            nextDueAt: getCardNextDue(db, cardId),
          },
        ];
      });
    },
    answer,
  };
}
