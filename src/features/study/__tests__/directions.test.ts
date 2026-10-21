import { eq } from 'drizzle-orm';

import { cardProgress, reviewLogs } from '@/db/schema';
import { createCard, directionsFor, ensureProgressRows } from '@/features/cards/repository';
import { createDeck, updateDeck } from '@/features/decks/repository';
import { createTestDb, fixedNow, makeReviewLog } from '@/test-utils';

import { getStudyCountsByDeck, getStudyQueue } from '../repository';

const now = fixedNow();
const input = { name: 'Deck', sourceLang: 'en', targetLang: 'ar' };
const rows = (db: ReturnType<typeof createTestDb>, cardId: string) =>
  db
    .select({ direction: cardProgress.direction })
    .from(cardProgress)
    .where(eq(cardProgress.cardId, cardId))
    .all()
    .map((r) => r.direction)
    .sort();

describe('study directions', () => {
  it('maps a deck direction to progress directions', () => {
    expect(directionsFor('forward')).toEqual(['forward']);
    expect(directionsFor('reverse')).toEqual(['reverse']);
    expect(directionsFor('both')).toEqual(['forward', 'reverse']);
  });

  it('new decks study forward by default; new cards get rows for every enabled direction', () => {
    const db = createTestDb();
    const forward = createDeck(db, input, now);
    expect(forward.studyDirection).toBe('forward');
    const both = createDeck(db, { ...input, studyDirection: 'both' }, now);
    const reverse = createDeck(db, { ...input, studyDirection: 'reverse' }, now);
    expect(rows(db, createCard(db, forward.id, { term: 'a', translation: 'a' }, now).id)).toEqual([
      'forward',
    ]);
    expect(rows(db, createCard(db, both.id, { term: 'b', translation: 'b' }, now).id)).toEqual([
      'forward',
      'reverse',
    ]);
    expect(rows(db, createCard(db, reverse.id, { term: 'c', translation: 'c' }, now).id)).toEqual([
      'reverse',
    ]);
  });

  it('switching to "both" backfills reverse rows once (idempotent)', () => {
    const db = createTestDb();
    const deck = createDeck(db, input, now);
    const a = createCard(db, deck.id, { term: 'a', translation: 'a' }, now);
    const b = createCard(db, deck.id, { term: 'b', translation: 'b' }, now);

    updateDeck(db, deck.id, { ...input, studyDirection: 'both' }, now);
    expect(rows(db, a.id)).toEqual(['forward', 'reverse']);
    expect(rows(db, b.id)).toEqual(['forward', 'reverse']);
    expect(ensureProgressRows(db, deck.id, now)).toBe(0);
    expect(db.select().from(cardProgress).all()).toHaveLength(4);
  });

  it('switching a direction off hides it from queues but keeps its rows and history', () => {
    const db = createTestDb();
    const deck = createDeck(db, { ...input, studyDirection: 'both' }, now);
    const card = createCard(db, deck.id, { term: 'a', translation: 'a' }, now);
    makeReviewLog(db, { cardId: card.id, direction: 'reverse', reviewedAt: fixedNow(-1000) });
    expect(
      getStudyQueue(db, { deckId: deck.id }, now)
        .map((i) => i.direction)
        .sort(),
    ).toEqual(['forward', 'reverse']);

    updateDeck(db, deck.id, { ...input, studyDirection: 'forward' }, now);
    expect(getStudyQueue(db, { deckId: deck.id }, now).map((i) => i.direction)).toEqual([
      'forward',
    ]);
    expect(getStudyCountsByDeck(db, now)[deck.id]).toEqual({ due: 0, new: 1 });
    expect(rows(db, card.id)).toEqual(['forward', 'reverse']);
    expect(db.select().from(reviewLogs).all()).toHaveLength(1);
  });

  it('schedules each direction independently', () => {
    const db = createTestDb();
    const deck = createDeck(db, { ...input, studyDirection: 'both' }, now);
    const card = createCard(db, deck.id, { term: 'a', translation: 'a' }, now);
    db.update(cardProgress)
      .set({ state: 'review', dueAt: fixedNow(24 * 3600_000) })
      .where(eq(cardProgress.direction, 'forward'))
      .run();
    const queue = getStudyQueue(db, { deckId: deck.id }, now);
    expect(queue).toEqual([
      expect.objectContaining({ cardId: card.id, direction: 'reverse', isNew: true }),
    ]);
  });

  it('updating a deck without a direction keeps the current one', () => {
    const db = createTestDb();
    const deck = createDeck(db, { ...input, studyDirection: 'both' }, now);
    expect(updateDeck(db, deck.id, { ...input, name: 'Renamed' }, now)?.studyDirection).toBe(
      'both',
    );
  });
});
