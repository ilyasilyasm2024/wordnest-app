import { eq } from 'drizzle-orm';

import { cardProgress, reviewLogs } from '@/db/schema';
import { createCard, getCard, listCards } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { getCardTags, setCardTags } from '@/features/tags/repository';
import { createTestDb, fixedNow, makeReviewLog } from '@/test-utils';

import { addTagToCards, deleteCards, moveCards, resetProgress, restoreCards } from '../repository';

const now = fixedNow();
const DAY = 86_400_000;

function setup() {
  const db = createTestDb();
  const from = createDeck(db, { name: 'From', sourceLang: 'en', targetLang: 'fr' }, now);
  const to = createDeck(
    db,
    { name: 'To', sourceLang: 'en', targetLang: 'fr', studyDirection: 'both' },
    now,
  );
  const a = createCard(db, from.id, { term: 'a', translation: 'a' }, now);
  const b = createCard(db, from.id, { term: 'b', translation: 'b' }, now);
  const progressOf = (cardId: string) =>
    db.select().from(cardProgress).where(eq(cardProgress.cardId, cardId)).all();
  return { db, from, to, a, b, progressOf };
}

describe('moveCards', () => {
  it('moves cards keeping progress, history and tags, and adds rows the target deck needs', () => {
    const { db, from, to, a, b, progressOf } = setup();
    db.update(cardProgress)
      .set({ state: 'review', intervalDays: 9 })
      .where(eq(cardProgress.cardId, a.id))
      .run();
    makeReviewLog(db, { cardId: a.id });
    setCardTags(db, a.id, ['food'], now);

    expect(moveCards(db, [a.id, b.id], to.id, now)).toBe(2);
    expect(listCards(db, from.id)).toEqual([]);
    expect(listCards(db, to.id)).toHaveLength(2);
    const rows = progressOf(a.id);
    expect(rows.find((r) => r.direction === 'forward')).toMatchObject({
      state: 'review',
      intervalDays: 9,
    });
    expect(rows.find((r) => r.direction === 'reverse')).toMatchObject({ state: 'new' }); // target studies both
    expect(db.select().from(reviewLogs).all()).toHaveLength(1);
    expect(getCardTags(db, a.id).map((t) => t.name)).toEqual(['food']);
  });

  it('does nothing for an empty selection', () => {
    const { db, to } = setup();
    expect(moveCards(db, [], to.id, now)).toBe(0);
  });
});

describe('delete and undo', () => {
  it('soft-deletes and restores the same cards', () => {
    const { db, from, a, b } = setup();
    expect(deleteCards(db, [a.id], now)).toBe(1);
    expect(listCards(db, from.id).map((c) => c.id)).toEqual([b.id]);
    expect(restoreCards(db, [a.id], fixedNow(1000))).toBe(1);
    expect(getCard(db, a.id)?.deletedAt).toBeNull();
    expect(restoreCards(db, [b.id], now)).toBe(0); // not deleted: untouched
  });
});

describe('resetProgress', () => {
  it('makes cards new again in every direction but keeps their review history', () => {
    const { db, a, progressOf } = setup();
    db.update(cardProgress)
      .set({
        state: 'review',
        intervalDays: 40,
        easeFactor: 1.7,
        repetitions: 6,
        lapses: 3,
        dueAt: fixedNow(40 * DAY),
      })
      .where(eq(cardProgress.cardId, a.id))
      .run();
    makeReviewLog(db, { cardId: a.id, rating: 'again' });

    resetProgress(db, [a.id], now);

    expect(progressOf(a.id)[0]).toMatchObject({
      state: 'new',
      intervalDays: 0,
      easeFactor: 2.5,
      repetitions: 0,
      lapses: 0,
      dueAt: now,
      lastReviewedAt: null,
    });
    expect(db.select().from(reviewLogs).all()).toHaveLength(1);
  });
});

describe('addTagToCards', () => {
  it('adds a tag to every card once, keeping existing tags', () => {
    const { db, a, b } = setup();
    setCardTags(db, a.id, ['old', 'verbs'], now);
    addTagToCards(db, [a.id, b.id], 'Verbs', now);
    addTagToCards(db, [a.id, b.id], 'verbs', now);
    expect(getCardTags(db, a.id).map((t) => t.name)).toEqual(['old', 'verbs']);
    expect(getCardTags(db, b.id).map((t) => t.name)).toEqual(['verbs']);
  });
});
