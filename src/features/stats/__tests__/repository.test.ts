import { eq } from 'drizzle-orm';

import { cardProgress } from '@/db/schema';
import { createCard, deleteCard } from '@/features/cards/repository';
import { createDeck, updateDeck } from '@/features/decks/repository';
import { createTestDb, fixedNow, makeReviewLog } from '@/test-utils';

import { getStatsData, listStatsDecks } from '../repository';
import { forecast, statusTotals } from '../stats';

const now = fixedNow();
const DAY = 86_400_000;

function setup() {
  const db = createTestDb();
  const deck = createDeck(db, { name: 'B deck', sourceLang: 'en', targetLang: 'fr' }, now);
  const other = createDeck(db, { name: 'A deck', sourceLang: 'en', targetLang: 'fr' }, now);
  const add = (deckId: string, term: string) =>
    createCard(db, deckId, { term, translation: `${term}-t` }, now);
  const set = (cardId: string, values: Partial<typeof cardProgress.$inferInsert>) =>
    db.update(cardProgress).set(values).where(eq(cardProgress.cardId, cardId)).run();
  return { db, deck, other, add, set };
}

describe('getStatsData', () => {
  it('collects progress, answers, due dates and the hardest words', () => {
    const { db, deck, other, add, set } = setup();
    const a = add(deck.id, 'a');
    const b = add(deck.id, 'b');
    const c = add(other.id, 'c');
    add(deck.id, 'fresh');
    set(a.id, { state: 'review', intervalDays: 30, lapses: 4, dueAt: fixedNow(3 * DAY) });
    set(b.id, { state: 'learning', lapses: 1, dueAt: fixedNow(-DAY) });
    set(c.id, { state: 'review', intervalDays: 2, lapses: 2, dueAt: fixedNow(DAY) });
    makeReviewLog(db, { cardId: a.id, rating: 'again' });
    makeReviewLog(db, { cardId: c.id, rating: 'good' });

    const all = getStatsData(db);
    expect(statusTotals(all.progress)).toEqual({ total: 4, new: 1, learning: 2, mastered: 1 });
    expect(all.reviews.map((r) => [r.deckId, r.rating])).toHaveLength(2);
    expect(all.reviews.map((r) => [r.deckId, r.rating])).toEqual(
      expect.arrayContaining([
        [deck.id, 'again'],
        [other.id, 'good'],
      ]),
    );
    expect(all.dueDates).toHaveLength(3);
    expect(forecast(all.dueDates, now, 4).map((day) => day.count)).toEqual([1, 1, 0, 1]);
    expect(all.hardest.map((w) => [w.term, w.lapses])).toEqual([
      ['a', 4],
      ['c', 2],
      ['b', 1],
    ]);

    const one = getStatsData(db, deck.id);
    expect(statusTotals(one.progress).total).toBe(3);
    expect(one.reviews).toHaveLength(1);
    expect(one.hardest.map((w) => w.term)).toEqual(['a', 'b']);
  });

  it('leaves out deleted words and switched-off directions, but keeps their answers', () => {
    const { db, deck, add, set } = setup();
    const a = add(deck.id, 'a');
    set(a.id, { lapses: 3 });
    makeReviewLog(db, { cardId: a.id });
    updateDeck(
      db,
      deck.id,
      { name: deck.name, sourceLang: 'en', targetLang: 'fr', studyDirection: 'both' },
      now,
    );
    updateDeck(
      db,
      deck.id,
      { name: deck.name, sourceLang: 'en', targetLang: 'fr', studyDirection: 'forward' },
      now,
    );
    expect(getStatsData(db).progress).toHaveLength(1);

    deleteCard(db, a.id, now);
    const data = getStatsData(db);
    expect(data.progress).toEqual([]);
    expect(data.hardest).toEqual([]);
    expect(data.reviews).toHaveLength(1);
  });

  it('is empty for a new user', () => {
    expect(getStatsData(createTestDb())).toEqual({
      progress: [],
      reviews: [],
      dueDates: [],
      hardest: [],
    });
  });
});

describe('listStatsDecks', () => {
  it('lists live decks that have words, by name', () => {
    const { db, deck, other, add } = setup();
    createDeck(db, { name: 'Empty', sourceLang: 'en', targetLang: 'fr' }, now);
    add(deck.id, 'x');
    add(deck.id, 'y');
    add(other.id, 'z');
    expect(listStatsDecks(db).map((d) => d.name)).toEqual(['A deck', 'B deck']);
  });
});
