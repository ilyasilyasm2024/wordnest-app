import { eq } from 'drizzle-orm';

import { cardProgress, syncOutbox } from '@/db/schema';
import {
  createCard,
  deleteCard,
  getCard,
  listCards,
  setFavorite,
  updateCard,
} from '@/features/cards/repository';
import { createDeck, deleteDeck, listDecks, updateDeck } from '@/features/decks/repository';
import { getCardTags, listTags, setCardTags } from '@/features/tags/repository';
import { createTestDb, makeReviewLog } from '@/test-utils';
import { fakeRemote } from '@/test-utils/fakeRemote';

import { readOutbox } from '../local';
import { syncOnce } from '../engine';

const USER = 'user-1';
const at = () => new Date();
const deckInput = { name: 'Food', sourceLang: 'en', targetLang: 'fr' };

/** Two phones of the same user and one server. */
function world() {
  const server = fakeRemote();
  const a = createTestDb();
  const b = createTestDb();
  const sync = (db: typeof a) => syncOnce(db, server, USER);
  return { server, a, b, sync };
}

/** Pretend the last local change to a row happened at `ms` (the trigger stamps real time). */
function changedAt(db: ReturnType<typeof createTestDb>, key: string, ms: number) {
  db.update(syncOutbox).set({ changedAt: ms }).where(eq(syncOutbox.rowKey, key)).run();
}

describe('sync engine', () => {
  it('a deck made on phone A shows up on phone B, with words, progress and history', async () => {
    const { a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    const apple = createCard(a, deck.id, { term: 'apple', translation: 'pomme' }, at());
    a.update(cardProgress)
      .set({ state: 'review', intervalDays: 6 })
      .where(eq(cardProgress.cardId, apple.id))
      .run();
    makeReviewLog(a, { cardId: apple.id });
    setCardTags(a, apple.id, ['fruit'], at());

    await sync(a);
    await sync(b);

    expect(listDecks(b).map((d) => [d.name, d.cardCount])).toEqual([['Food', 1]]);
    expect(getCard(b, apple.id)).toMatchObject({ term: 'apple', translation: 'pomme' });
    expect(b.select().from(cardProgress).all()).toEqual([
      expect.objectContaining({ cardId: apple.id, state: 'review', intervalDays: 6 }),
    ]);
    expect(getCardTags(b, apple.id).map((t) => t.name)).toEqual(['fruit']);
    expect(readOutbox(b)).toEqual([]);
  });

  it('first sign-in on a phone that already has words merges both sides (no data loss)', async () => {
    const { a, b, sync } = world();
    createDeck(a, { ...deckInput, name: 'From A' }, at());
    createDeck(b, { ...deckInput, name: 'From B' }, at());
    await sync(a);
    await sync(b);
    await sync(a);
    expect(
      listDecks(a)
        .map((d) => d.name)
        .sort(),
    ).toEqual(['From A', 'From B']);
    expect(
      listDecks(b)
        .map((d) => d.name)
        .sort(),
    ).toEqual(['From A', 'From B']);
  });

  it('offline edits wait in the outbox and are uploaded when back online', async () => {
    const { server, a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    await sync(a);
    server.setOnline(false);
    updateDeck(a, deck.id, { ...deckInput, name: 'Kitchen' }, at());
    await expect(sync(a)).rejects.toThrow('Network request failed');
    expect(readOutbox(a).map((e) => e.key)).toEqual([deck.id]);

    server.setOnline(true);
    await sync(a);
    expect(readOutbox(a)).toEqual([]);
    await sync(b);
    expect(listDecks(b)[0].name).toBe('Kitchen');
  });

  it('conflicting edits: the later change wins on both phones', async () => {
    const { a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    const card = createCard(a, deck.id, { term: 'apple', translation: 'pomme' }, at());
    await sync(a);
    await sync(b);

    updateCard(a, card.id, { term: 'apple', translation: 'pomme (A)' }, at());
    changedAt(a, card.id, Date.now() + 2000);
    updateCard(b, card.id, { term: 'apple', translation: 'pomme (B)' }, at());
    changedAt(b, card.id, Date.now() + 1000);

    await sync(b);
    await sync(a); // A is newer: keeps its value and uploads it
    await sync(b); // B takes A's newer value
    expect(getCard(a, card.id)?.translation).toBe('pomme (A)');
    expect(getCard(b, card.id)?.translation).toBe('pomme (A)');
  });

  it('a deck deleted while signed out stays deleted after signing in again, on every phone', async () => {
    const { server, a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    createCard(a, deck.id, { term: 'apple', translation: 'pomme' }, at());
    await sync(a);
    await sync(b);

    // Signed out on A: no sync happens, the deletion waits in the outbox.
    deleteDeck(a, deck.id, at());
    expect(listDecks(a)).toEqual([]);

    // Signed in again with the same account.
    await sync(a);
    expect(listDecks(a)).toEqual([]);
    expect(server.rows('decks')[0].deleted_at).not.toBeNull();
    await sync(b);
    expect(listDecks(b)).toEqual([]);
  });

  it('a newer server edit replaces an older pending local edit', async () => {
    const { a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    await sync(a);
    await sync(b);
    updateDeck(b, deck.id, { ...deckInput, name: 'Old edit' }, at());
    changedAt(b, deck.id, Date.now() - 60_000);
    updateDeck(a, deck.id, { ...deckInput, name: 'New edit' }, at());
    await sync(a);
    await sync(b);
    await sync(a);
    expect(listDecks(b)[0].name).toBe('New edit');
    expect(listDecks(a)[0].name).toBe('New edit');
  });

  it('a favorite (star) syncs to the other phone', async () => {
    const { a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    const card = createCard(a, deck.id, { term: 'apple', translation: 'pomme' }, at());
    await sync(a);
    await sync(b);
    setFavorite(a, card.id, true, at());
    await sync(a);
    await sync(b);
    expect(getCard(b, card.id)?.isFavorite).toBe(true);
  });

  it('deleting a word on one phone deletes it on the other', async () => {
    const { a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    const card = createCard(a, deck.id, { term: 'apple', translation: 'pomme' }, at());
    await sync(a);
    await sync(b);
    deleteCard(a, card.id, at());
    await sync(a);
    await sync(b);
    expect(listCards(b, deck.id)).toEqual([]);
  });

  it('removing a tag from a word propagates (hard delete → tombstone)', async () => {
    const { a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    const card = createCard(a, deck.id, { term: 'apple', translation: 'pomme' }, at());
    setCardTags(a, card.id, ['fruit', 'red'], at());
    await sync(a);
    await sync(b);
    setCardTags(a, card.id, ['fruit'], at());
    await sync(a);
    await sync(b);
    expect(getCardTags(b, card.id).map((t) => t.name)).toEqual(['fruit']);
  });

  it('review history is a union: answers from both phones are kept', async () => {
    const { a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    const card = createCard(a, deck.id, { term: 'apple', translation: 'pomme' }, at());
    await sync(a);
    await sync(b);
    makeReviewLog(a, { cardId: card.id, rating: 'good' });
    makeReviewLog(b, { cardId: card.id, rating: 'again' });
    makeReviewLog(b, { cardId: card.id, rating: 'easy' });
    await sync(a);
    await sync(b);
    await sync(a);
    const ratings = (db: typeof a) =>
      db.$client.prepare('SELECT rating FROM review_logs ORDER BY rating').all();
    expect(ratings(a)).toEqual([{ rating: 'again' }, { rating: 'easy' }, { rating: 'good' }]);
    expect(ratings(b)).toEqual(ratings(a));
  });

  it('the same tag created on both phones offline is merged into one', async () => {
    const { a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    const apple = createCard(a, deck.id, { term: 'apple', translation: 'pomme' }, at());
    const pear = createCard(a, deck.id, { term: 'pear', translation: 'poire' }, at());
    await sync(a);
    await sync(b);
    setCardTags(a, apple.id, ['fruit'], at());
    setCardTags(b, pear.id, ['fruit'], at());

    for (let i = 0; i < 3; i += 1) {
      await sync(a);
      await sync(b);
    }

    for (const db of [a, b]) {
      expect(listTags(db).map((t) => [t.name, t.cardCount])).toEqual([['fruit', 2]]);
    }
    expect(listTags(a)[0].id).toBe(listTags(b)[0].id);
  });

  it('is idempotent: syncing again changes nothing and uploads nothing', async () => {
    const { server, a, b, sync } = world();
    const deck = createDeck(a, deckInput, at());
    createCard(a, deck.id, { term: 'apple', translation: 'pomme' }, at());
    await sync(a);
    await sync(a); // pulls its own upload once
    const pushes = server.pushes;
    const third = await sync(a);
    expect(third).toEqual({ pulled: 0, applied: 0, pushed: 0 });
    expect(server.pushes).toBe(pushes);
    await sync(b);
    await sync(b);
    expect(listDecks(a)).toEqual(listDecks(b));
  });

  it('pulled rows are not uploaded back', async () => {
    const { a, b, sync } = world();
    createDeck(a, deckInput, at());
    await sync(a);
    const result = await sync(b);
    expect(result.applied).toBeGreaterThan(0);
    expect(result.pushed).toBe(0);
  });

  it('another account on the same phone uploads the local words to it', async () => {
    const server = fakeRemote();
    const db = createTestDb();
    createDeck(db, deckInput, at());
    await syncOnce(db, server, 'user-1');
    await syncOnce(db, server, 'user-2');
    expect(server.rows('decks')).toHaveLength(1); // fake server isn't per-user: same row twice
    expect(readOutbox(db)).toEqual([]);
  });
});
