import { fixedNow } from '@/test-utils';

import {
  answerCurrent,
  answerItem,
  buildQueue,
  createSession,
  currentItem,
  isFinished,
  remainingCounts,
  SESSION_CONFIG,
  summarize,
  type QueueItem,
  type StudySession,
} from '../session';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const LEAVES = DAY; // a delay that takes the card out of the session
const STAYS = 10 * MIN; // a learning step that brings it back

const item = (id: string, isNew = false): QueueItem => ({
  progressId: `p-${id}`,
  cardId: `c-${id}`,
  direction: 'forward',
  isNew,
});

const ids = (session: StudySession) => session.queue.map((i) => i.cardId.slice(2));

describe('buildQueue', () => {
  it('puts due reviews first, then new cards up to the limit', () => {
    const queue = buildQueue(
      [item('r1'), item('r2')],
      [item('n1', true), item('n2', true), item('n3', true)],
      2,
    );
    expect(queue.map((i) => i.cardId)).toEqual(['c-r1', 'c-r2', 'c-n1', 'c-n2']);
  });

  it('handles a zero or negative new limit', () => {
    expect(buildQueue([item('r1')], [item('n1', true)], 0)).toHaveLength(1);
    expect(buildQueue([], [item('n1', true)], -3)).toEqual([]);
  });

  it('ignores duplicate progress rows', () => {
    expect(buildQueue([item('a'), item('a')], [item('a', true)], 5)).toHaveLength(1);
  });
});

describe('answering', () => {
  const start = () =>
    createSession(
      buildQueue([item('a'), item('b'), item('c'), item('d'), item('e')], [], 0),
      fixedNow(),
    );

  it('removes a card scheduled outside the learn-ahead window', () => {
    const session = answerCurrent(start(), 'good', LEAVES);
    expect(ids(session)).toEqual(['b', 'c', 'd', 'e']);
    expect(currentItem(session)?.cardId).toBe('c-b');
  });

  it('brings a card back after a few others when its next step is soon (e.g. "again")', () => {
    const session = answerCurrent(start(), 'again', MIN);
    expect(ids(session)).toEqual(['b', 'c', 'd', 'a', 'e']);
    expect(SESSION_CONFIG.requeueGap).toBe(3);
  });

  it('re-queues at the end when fewer cards remain than the gap', () => {
    let session = createSession([item('a'), item('b')], fixedNow());
    session = answerCurrent(session, 'again', MIN);
    expect(ids(session)).toEqual(['b', 'a']);
  });

  it('uses the learn-ahead boundary inclusively', () => {
    expect(ids(answerCurrent(start(), 'good', SESSION_CONFIG.learnAheadMs))).toContain('a');
    expect(ids(answerCurrent(start(), 'good', SESSION_CONFIG.learnAheadMs + 1))).not.toContain('a');
  });

  it('a new card goes through its learning steps then leaves', () => {
    let session = createSession([item('n', true)], fixedNow());
    expect(remainingCounts(session)).toEqual({ new: 1, review: 0 });
    session = answerCurrent(session, 'good', STAYS); // step 2 in 10 min
    expect(ids(session)).toEqual(['n']);
    expect(remainingCounts(session)).toEqual({ new: 0, review: 1 });
    session = answerCurrent(session, 'good', DAY); // graduates
    expect(isFinished(session)).toBe(true);
  });

  it('ends when every card is out, and ignores answers after the end', () => {
    let session = createSession([item('a')], fixedNow());
    session = answerCurrent(session, 'easy', LEAVES);
    expect(isFinished(session)).toBe(true);
    expect(answerCurrent(session, 'good', LEAVES)).toBe(session);
  });

  it('answerItem answers any queued card, not only the first', () => {
    let session = start(); // a b c d e
    session = answerItem(session, 'p-c', 'good', LEAVES);
    expect(ids(session)).toEqual(['a', 'b', 'd', 'e']);
    session = answerItem(session, 'p-b', 'again', MIN); // removed, back after 3 others
    expect(ids(session)).toEqual(['a', 'd', 'e', 'b']);
    expect(answerItem(session, 'p-missing', 'good', LEAVES)).toBe(session);
  });

  it('does not mutate the previous session', () => {
    const before = start();
    const snapshot = structuredClone(before);
    answerCurrent(before, 'again', MIN);
    expect(before).toEqual(snapshot);
  });
});

describe('summarize', () => {
  it('counts answers, distinct cards, ratings, accuracy and duration', () => {
    let session = createSession([item('a'), item('b')], fixedNow());
    session = answerCurrent(session, 'again', MIN); // a comes back
    session = answerCurrent(session, 'good', LEAVES); // b
    session = answerCurrent(session, 'hard', LEAVES); // a
    expect(summarize(session, fixedNow(90_000))).toEqual({
      answers: 3,
      cards: 2,
      ratings: { again: 1, hard: 1, good: 1, easy: 0 },
      accuracy: 2 / 3,
      durationMs: 90_000,
      missed: [{ cardId: 'c-a', mistakes: 1 }],
    });
  });

  it('lists missed cards, most mistakes first, then in order seen', () => {
    let session = createSession([item('a'), item('b'), item('c')], fixedNow());
    session = answerCurrent(session, 'again', MIN); // a ×1 → back after b, c
    session = answerCurrent(session, 'again', MIN); // b ×1
    session = answerCurrent(session, 'again', MIN); // c ×1
    session = answerCurrent(session, 'good', LEAVES); // a
    session = answerCurrent(session, 'again', MIN); // b ×2
    expect(summarize(session, fixedNow()).missed).toEqual([
      { cardId: 'c-b', mistakes: 2 },
      { cardId: 'c-a', mistakes: 1 },
      { cardId: 'c-c', mistakes: 1 },
    ]);
  });

  it('reports full accuracy and zero duration for an empty session', () => {
    expect(summarize(createSession([], fixedNow()), fixedNow(-5))).toMatchObject({
      answers: 0,
      accuracy: 1,
      durationMs: 0,
    });
  });
});
