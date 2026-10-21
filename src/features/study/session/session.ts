import type { Direction, Rating } from '@/db/schema';

/** One card (in one direction) to study. */
export type QueueItem = {
  progressId: string;
  cardId: string;
  direction: Direction;
  /** Never studied before (for counts and the daily new-card limit). */
  isNew: boolean;
};

export const SESSION_CONFIG = {
  /** Answers scheduling a card within this delay bring it back in the same session. */
  learnAheadMs: 20 * 60_000,
  /** How many other cards are shown before a re-queued card comes back. */
  requeueGap: 3,
} as const;

export type StudySession = {
  queue: readonly QueueItem[];
  startedAt: Date;
  /** Total answers given (a card answered twice counts twice). */
  answers: number;
  ratings: Record<Rating, number>;
  /** Distinct cards answered at least once. */
  seen: readonly string[];
  /** "Again" answers per card id in this session. */
  mistakes: Readonly<Record<string, number>>;
};

export type SessionSummary = {
  answers: number;
  cards: number;
  ratings: Record<Rating, number>;
  /** Share of answers that were not "again", 0–1 (1 when nothing was answered). */
  accuracy: number;
  durationMs: number;
  /** Cards answered "again" at least once, most mistakes first. */
  missed: { cardId: string; mistakes: number }[];
};

const key = (item: QueueItem) => item.progressId;

/**
 * Builds the session order: due reviews first (as given, oldest due first), then new cards up to
 * `newLimit`. Duplicate progress rows are ignored.
 */
export function buildQueue(
  due: readonly QueueItem[],
  fresh: readonly QueueItem[],
  newLimit: number,
): QueueItem[] {
  const seen = new Set<string>();
  const queue: QueueItem[] = [];
  const push = (item: QueueItem) => {
    if (seen.has(key(item))) return;
    seen.add(key(item));
    queue.push(item);
  };
  due.forEach(push);
  fresh.slice(0, Math.max(0, newLimit)).forEach(push);
  return queue;
}

export function createSession(queue: readonly QueueItem[], startedAt: Date): StudySession {
  return {
    queue,
    startedAt,
    answers: 0,
    ratings: { again: 0, hard: 0, good: 0, easy: 0 },
    seen: [],
    mistakes: {},
  };
}

export function currentItem(session: StudySession): QueueItem | undefined {
  return session.queue[0];
}

export function isFinished(session: StudySession): boolean {
  return session.queue.length === 0;
}

/**
 * Records an answer to the current card. `delayMs` is the scheduler's delay until the next review:
 * if it falls inside the session's learn-ahead window (learning steps, "again"), the card comes
 * back after a few other cards; otherwise it leaves the session.
 */
export function answerCurrent(
  session: StudySession,
  rating: Rating,
  delayMs: number,
): StudySession {
  const item = session.queue[0];
  return item ? answerItem(session, item.progressId, rating, delayMs) : session;
}

/**
 * Like `answerCurrent`, for any queued item (multi-card modes such as Match answer several
 * cards at once). The item is removed from wherever it is, then re-queued or dropped.
 */
export function answerItem(
  session: StudySession,
  progressId: string,
  rating: Rating,
  delayMs: number,
): StudySession {
  const index = session.queue.findIndex((queued) => queued.progressId === progressId);
  if (index < 0) return session;
  const item = session.queue[index];
  const rest = [...session.queue.slice(0, index), ...session.queue.slice(index + 1)];

  const comesBack = delayMs <= SESSION_CONFIG.learnAheadMs;
  const queue = comesBack
    ? [
        ...rest.slice(0, SESSION_CONFIG.requeueGap),
        { ...item, isNew: false },
        ...rest.slice(SESSION_CONFIG.requeueGap),
      ]
    : rest;

  return {
    ...session,
    queue,
    answers: session.answers + 1,
    ratings: { ...session.ratings, [rating]: session.ratings[rating] + 1 },
    seen: session.seen.includes(item.cardId) ? session.seen : [...session.seen, item.cardId],
    mistakes:
      rating === 'again'
        ? { ...session.mistakes, [item.cardId]: (session.mistakes[item.cardId] ?? 0) + 1 }
        : session.mistakes,
  };
}

/** Remaining cards: new vs. already-studied (for the progress header). */
export function remainingCounts(session: StudySession): { new: number; review: number } {
  const fresh = session.queue.filter((item) => item.isNew).length;
  return { new: fresh, review: session.queue.length - fresh };
}

export function summarize(session: StudySession, now: Date): SessionSummary {
  const { answers, ratings } = session;
  return {
    answers,
    cards: session.seen.length,
    ratings,
    accuracy: answers === 0 ? 1 : (answers - ratings.again) / answers,
    durationMs: Math.max(0, now.getTime() - session.startedAt.getTime()),
    missed: Object.entries(session.mistakes)
      .map(([cardId, mistakes]) => ({ cardId, mistakes }))
      .sort(
        (a, b) =>
          b.mistakes - a.mistakes ||
          session.seen.indexOf(a.cardId) - session.seen.indexOf(b.cardId),
      ),
  };
}
