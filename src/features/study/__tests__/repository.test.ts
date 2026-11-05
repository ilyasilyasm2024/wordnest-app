import { eq } from 'drizzle-orm';

import { cardProgress, reviewLogs } from '@/db/schema';
import { createCard, deleteCard } from '@/features/cards/repository';
import { deleteDeck } from '@/features/decks/repository';
import { createTestDb, fixedNow, makeDeck, makeReviewLog } from '@/test-utils';

import { getSetting } from '@/features/settings/repository';

import {
  countIntroducedToday,
  getCardNextDue,
  getCardRatings,
  getDifficultyLevels,
  getDueItems,
  getNewItems,
  getSchedulingState,
  getStudyCountsByDeck,
  getStudyOutlook,
  getStudyQueue,
  getTotalStudyCounts,
  newCardsPerSession,
  saveReview,
  type ReviewToSave,
} from '../repository';
import { schedule } from '../scheduler';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const now = fixedNow(); // 2026-01-15T10:00Z (TZ=UTC in tests)

function setup() {
  const db = createTestDb();
  const deck = makeDeck(db, { newCardsPerDay: 2 });
  const add = (term: string, offsetMs = 0) =>
    createCard(db, deck.id, { term, translation: term }, fixedNow(offsetMs));
  const progressOf = (cardId: string) =>
    db.select().from(cardProgress).where(eq(cardProgress.cardId, cardId)).get()!;
  const setProgress = (cardId: string, values: Partial<typeof cardProgress.$inferInsert>) =>
    db.update(cardProgress).set(values).where(eq(cardProgress.cardId, cardId)).run();
  return { db, deck, add, progressOf, setProgress };
}

/** Builds the saveReview payload for answering a card's forward progress with `rating`. */
function reviewFor(
  db: ReturnType<typeof setup>['db'],
  progressId: string,
  cardId: string,
  rating: 'again' | 'hard' | 'good' | 'easy',
): ReviewToSave {
  const result = schedule(getSchedulingState(db, progressId)!, rating, now);
  return {
    progressId,
    cardId,
    direction: 'forward',
    next: result.progress,
    mode: 'flashcard',
    rating,
    reviewedAt: now,
    prevIntervalDays: result.log.prevIntervalDays,
    newIntervalDays: result.log.newIntervalDays,
    durationMs: 4200,
  };
}

describe('getDueItems', () => {
  it('returns studied cards due now or earlier, oldest due first; never new cards', () => {
    const { db, deck, add, setProgress } = setup();
    const late = add('late');
    const early = add('early');
    const future = add('future');
    add('brand-new');
    setProgress(late.id, { state: 'review', dueAt: fixedNow(-HOUR) });
    setProgress(early.id, { state: 'learning', dueAt: fixedNow(-DAY) });
    setProgress(future.id, { state: 'review', dueAt: fixedNow(MIN) });

    const due = getDueItems(db, { deckId: deck.id }, now);
    expect(due.map((i) => i.cardId)).toEqual([early.id, late.id]);
    expect(due.every((i) => !i.isNew)).toBe(true);
  });

  it('includes a card due exactly now', () => {
    const { db, add, setProgress } = setup();
    const card = add('exact');
    setProgress(card.id, { state: 'review', dueAt: now });
    expect(getDueItems(db, {}, now).map((i) => i.cardId)).toEqual([card.id]);
  });

  it('excludes deleted cards and cards of deleted decks; scopes by deck', () => {
    const { db, deck, add, setProgress } = setup();
    const other = makeDeck(db);
    const kept = add('kept');
    const removed = add('removed');
    const elsewhere = createCard(db, other.id, { term: 'x', translation: 'x' }, now);
    for (const id of [kept.id, removed.id, elsewhere.id]) {
      setProgress(id, { state: 'review', dueAt: fixedNow(-MIN) });
    }
    deleteCard(db, removed.id, now);

    expect(getDueItems(db, { deckId: deck.id }, now).map((i) => i.cardId)).toEqual([kept.id]);
    expect(getDueItems(db, {}, now)).toHaveLength(2);
    deleteDeck(db, other.id, now);
    expect(getDueItems(db, {}, now).map((i) => i.cardId)).toEqual([kept.id]);
  });
});

describe('new cards and the per-session limit', () => {
  it('returns new cards oldest first, up to the limit', () => {
    const { db, deck, add } = setup();
    const first = add('first', 0);
    const second = add('second', MIN);
    add('third', 2 * MIN);
    const items = getNewItems(db, deck.id, 2);
    expect(items.map((i) => i.cardId)).toEqual([first.id, second.id]);
    expect(items.every((i) => i.isNew)).toBe(true);
    expect(getNewItems(db, deck.id, 0)).toEqual([]);
  });

  it('counts only cards whose first-ever review is today', () => {
    const { db, deck, add } = setup();
    const today = add('today');
    const yesterday = add('yesterday');
    makeReviewLog(db, { cardId: today.id, reviewedAt: fixedNow(-HOUR) }); // 09:00 today
    makeReviewLog(db, { cardId: today.id, reviewedAt: fixedNow(-MIN) }); // same card again
    makeReviewLog(db, { cardId: yesterday.id, reviewedAt: fixedNow(-DAY) }); // first review yesterday
    makeReviewLog(db, { cardId: yesterday.id, reviewedAt: fixedNow(-MIN) }); // reviewed again today
    expect(countIntroducedToday(db, deck.id, now)).toBe(1);
  });

  it('treats local midnight as the day boundary', () => {
    const { db, deck, add } = setup();
    const card = add('midnight');
    makeReviewLog(db, { cardId: card.id, reviewedAt: new Date('2026-01-15T00:00:00.000Z') });
    expect(countIntroducedToday(db, deck.id, now)).toBe(1);
    expect(countIntroducedToday(db, deck.id, new Date('2026-01-16T00:00:00.000Z'))).toBe(0);
  });

  it('newCardsPerSession is the deck limit, whatever was introduced today', () => {
    const { db, deck, add } = setup();
    expect(newCardsPerSession(db, deck.id)).toBe(2);
    for (const term of ['a', 'b', 'c'])
      makeReviewLog(db, { cardId: add(term).id, reviewedAt: now });
    expect(newCardsPerSession(db, deck.id)).toBe(2);
    expect(newCardsPerSession(db, 'missing')).toBe(0);
  });
});

describe('getStudyQueue', () => {
  it('builds due reviews first, then the allowed new cards', () => {
    const { db, deck, add, setProgress } = setup();
    const due = add('due');
    setProgress(due.id, { state: 'review', dueAt: fixedNow(-MIN) });
    const n1 = add('n1', MIN);
    const n2 = add('n2', 2 * MIN);
    add('n3', 3 * MIN);
    expect(getStudyQueue(db, { deckId: deck.id }, now).map((i) => i.cardId)).toEqual([
      due.id,
      n1.id,
      n2.id,
    ]);
  });

  it('the next session brings the next new cards, even on the same day', () => {
    const { db, deck, add, progressOf } = setup(); // limit 2
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((term, i) => add(term, i * MIN));
    expect(getStudyQueue(db, { deckId: deck.id }, now).map((i) => i.cardId)).toEqual([a.id, b.id]);
    for (const card of [a, b])
      saveReview(db, reviewFor(db, progressOf(card.id).id, card.id, 'easy'));
    expect(getStudyQueue(db, { deckId: deck.id }, now).map((i) => i.cardId)).toEqual([c.id, d.id]);
    expect(getStudyCountsByDeck(db, now)[deck.id]).toEqual({ due: 0, new: 2 });
  });

  it("applies each deck's own limit when studying all decks", () => {
    const { db, deck, add } = setup(); // limit 2
    const other = makeDeck(db, { newCardsPerDay: 1 });
    for (const term of ['a', 'b', 'c']) add(term);
    for (const term of ['x', 'y']) createCard(db, other.id, { term, translation: term }, now);
    const queue = getStudyQueue(db, {}, now);
    expect(queue).toHaveLength(3);
    expect(queue.every((i) => i.isNew)).toBe(true);
    expect(getStudyQueue(db, { deckId: deck.id }, now)).toHaveLength(2);
  });
});

describe('saveReview', () => {
  it('updates the scheduling state and appends a review log atomically', () => {
    const { db, add, progressOf } = setup();
    const card = add('apple');
    const progress = progressOf(card.id);
    const review = reviewFor(db, progress.id, card.id, 'good');

    saveReview(db, review);

    expect(getSchedulingState(db, progress.id)).toEqual(review.next);
    expect(progressOf(card.id).updatedAt).toEqual(now);
    expect(db.select().from(reviewLogs).all()).toEqual([
      expect.objectContaining({
        cardId: card.id,
        rating: 'good',
        mode: 'flashcard',
        durationMs: 4200,
        reviewedAt: now,
      }),
    ]);
  });

  it('rolls back the progress update if the log cannot be written', () => {
    const { db, add, progressOf } = setup();
    const card = add('apple');
    const progress = progressOf(card.id);
    const before = getSchedulingState(db, progress.id);
    const review = { ...reviewFor(db, progress.id, card.id, 'easy'), cardId: 'missing-card' };

    expect(() => saveReview(db, review)).toThrow(); // log violates the foreign key
    expect(getSchedulingState(db, progress.id)).toEqual(before);
    expect(db.select().from(reviewLogs).all()).toEqual([]);
  });

  it('a studied card leaves the new queue and is due again only on its next date', () => {
    const { db, deck, add, progressOf } = setup();
    const card = add('apple');
    saveReview(db, reviewFor(db, progressOf(card.id).id, card.id, 'easy')); // +4 days

    expect(getNewItems(db, deck.id, 10)).toEqual([]);
    expect(getDueItems(db, {}, fixedNow(3 * DAY))).toEqual([]);
    expect(getDueItems(db, {}, fixedNow(4 * DAY)).map((i) => i.cardId)).toEqual([card.id]);
    expect(countIntroducedToday(db, deck.id, now)).toBe(1);
  });
});

describe('study counts', () => {
  it('per deck: due reviews and new cards allowed today; due + new = queue size', () => {
    const { db, deck, add, setProgress } = setup(); // limit 2
    const due = add('due');
    setProgress(due.id, { state: 'review', dueAt: fixedNow(-MIN) });
    const later = add('later');
    setProgress(later.id, { state: 'review', dueAt: fixedNow(DAY) });
    for (const term of ['n1', 'n2', 'n3']) add(term);
    const other = makeDeck(db, { newCardsPerDay: 5 });
    createCard(db, other.id, { term: 'x', translation: 'x' }, now);
    const empty = makeDeck(db);

    const counts = getStudyCountsByDeck(db, now);
    expect(counts[deck.id]).toEqual({ due: 1, new: 2 });
    expect(counts[other.id]).toEqual({ due: 0, new: 1 });
    expect(counts[empty.id]).toEqual({ due: 0, new: 0 });
    for (const id of [deck.id, other.id, empty.id]) {
      expect(counts[id].due + counts[id].new).toBe(getStudyQueue(db, { deckId: id }, now).length);
    }
    expect(getTotalStudyCounts(db, now)).toEqual({ due: 1, new: 3 });
    expect(getStudyQueue(db, {}, now)).toHaveLength(4);
  });

  it('does not subtract new cards introduced today (per-session limit) and ignores deleted decks', () => {
    const { db, deck, add } = setup(); // limit 2
    makeReviewLog(db, { cardId: add('seen-today').id, reviewedAt: now });
    for (const term of ['a', 'b']) add(term);
    expect(getStudyCountsByDeck(db, now)[deck.id].new).toBe(2);
    deleteDeck(db, deck.id, now);
    expect(getStudyCountsByDeck(db, now)[deck.id]).toBeUndefined();
    expect(getTotalStudyCounts(db, now)).toEqual({ due: 0, new: 0 });
  });
});

describe('getStudyOutlook', () => {
  it('reports no cards for an empty app', () => {
    expect(getStudyOutlook(createTestDb(), now)).toEqual({
      totalCards: 0,
      nextDueAt: null,
      newWaiting: 0,
    });
  });

  it('gives the earliest future due date of studied cards and new cards over the limit', () => {
    const { db, add, setProgress } = setup(); // limit 2
    const soon = add('soon');
    const later = add('later');
    const overdue = add('overdue');
    setProgress(soon.id, { state: 'review', dueAt: fixedNow(2 * HOUR) });
    setProgress(later.id, { state: 'review', dueAt: fixedNow(3 * DAY) });
    setProgress(overdue.id, { state: 'review', dueAt: fixedNow(-HOUR) }); // due now, not "next"
    for (const term of ['n1', 'n2', 'n3', 'n4']) add(term);

    expect(getStudyOutlook(db, now)).toEqual({
      totalCards: 7,
      nextDueAt: fixedNow(2 * HOUR),
      newWaiting: 2,
    });
  });

  it('ignores deleted cards', () => {
    const { db, add, setProgress } = setup();
    const card = add('gone');
    setProgress(card.id, { state: 'review', dueAt: fixedNow(HOUR) });
    deleteCard(db, card.id, now);
    expect(getStudyOutlook(db, now)).toEqual({ totalCards: 0, nextDueAt: null, newWaiting: 0 });
  });
});

describe('difficulty queries', () => {
  it('getCardRatings returns a card history oldest first', () => {
    const { db, add } = setup();
    const card = add('apple');
    makeReviewLog(db, { cardId: card.id, rating: 'good', reviewedAt: fixedNow(2 * MIN) });
    makeReviewLog(db, { cardId: card.id, rating: 'again', reviewedAt: fixedNow(MIN) });
    expect(getCardRatings(db, card.id)).toEqual(['again', 'good']);
  });

  it('getDifficultyLevels gives badged cards only, scoped to a deck', () => {
    const { db, deck, add } = setup();
    const hard = add('hard');
    const fine = add('fine');
    for (let i = 0; i < 4; i++)
      makeReviewLog(db, { cardId: hard.id, rating: 'again', reviewedAt: fixedNow(i) });
    makeReviewLog(db, { cardId: fine.id, rating: 'again' });
    const other = makeDeck(db);
    const elsewhere = createCard(db, other.id, { term: 'x', translation: 'x' }, now);
    for (let i = 0; i < 7; i++)
      makeReviewLog(db, { cardId: elsewhere.id, rating: 'again', reviewedAt: fixedNow(i) });

    const settings = getSetting(db, 'difficulty');
    expect([...getDifficultyLevels(db, settings, deck.id)]).toEqual([[hard.id, 2]]);
    expect(getDifficultyLevels(db, settings).get(elsewhere.id)).toBe(3);
  });

  it('getCardNextDue is the earliest due date of the card', () => {
    const { db, add, setProgress } = setup();
    const card = add('apple');
    setProgress(card.id, { dueAt: fixedNow(DAY) });
    expect(getCardNextDue(db, card.id)).toEqual(fixedNow(DAY));
    expect(getCardNextDue(db, 'missing')).toBeNull();
  });
});
