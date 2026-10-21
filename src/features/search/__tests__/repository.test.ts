import { eq } from 'drizzle-orm';

import { cardProgress, cardTags, cards } from '@/db/schema';
import { createCard, deleteCard } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { setCardTags } from '@/features/tags/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { filterCards } from '../query';
import { loadSearchableCards } from '../repository';

const now = fixedNow();

describe('loadSearchableCards', () => {
  it('loads live cards with enabled-direction progress, tag ids and deck info', () => {
    const db = createTestDb();
    const deck = createDeck(
      db,
      { name: 'Fruits', sourceLang: 'en', targetLang: 'fr', studyDirection: 'forward' },
      now,
    );
    const other = createDeck(db, { name: 'Other', sourceLang: 'en', targetLang: 'ar' }, now);
    const apple = createCard(db, deck.id, { term: 'apple', translation: 'pomme' }, now);
    const gone = createCard(db, deck.id, { term: 'gone', translation: 'x' }, now);
    createCard(db, other.id, { term: 'book', translation: 'كتاب' }, now);
    deleteCard(db, gone.id, now);
    setCardTags(db, apple.id, ['food'], now);
    // A reverse row exists but the deck only studies forward: it must be ignored.
    db.insert(cardProgress)
      .values({
        id: 'rev',
        cardId: apple.id,
        direction: 'reverse',
        dueAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    const list = loadSearchableCards(db, deck.id);
    expect(list.map((c) => c.term)).toEqual(['apple']);
    expect(list[0]).toMatchObject({ deckName: 'Fruits', deckSourceLang: 'en' });
    expect(list[0].progress).toHaveLength(1);
    expect(list[0].tagIds).toHaveLength(1);
    expect(
      loadSearchableCards(db)
        .map((c) => c.term)
        .sort(),
    ).toEqual(['apple', 'book']);
  });

  it('searches 5,000 cards within the time budget', () => {
    const db = createTestDb();
    const deck = createDeck(db, { name: 'Big', sourceLang: 'en', targetLang: 'fr' }, now);
    const rows = Array.from({ length: 5000 }, (_, i) => ({
      id: `c${i}`,
      deckId: deck.id,
      term: `word ${i}`,
      translation: `mot ${i}`,
      example: i % 7 === 0 ? `example sentence number ${i}` : null,
      createdAt: now,
      updatedAt: now,
    }));
    db.$client.transaction(() => {
      for (let i = 0; i < rows.length; i += 500)
        db.insert(cards)
          .values(rows.slice(i, i + 500))
          .run();
      for (let i = 0; i < rows.length; i += 500) {
        db.insert(cardProgress)
          .values(
            rows.slice(i, i + 500).map((r) => ({
              id: `p-${r.id}`,
              cardId: r.id,
              direction: 'forward' as const,
              dueAt: now,
              createdAt: now,
              updatedAt: now,
            })),
          )
          .run();
      }
    })();
    expect(db.select().from(cardTags).where(eq(cardTags.cardId, 'c1')).all()).toEqual([]);

    const started = performance.now();
    const all = loadSearchableCards(db, deck.id);
    const found = filterCards(all, { query: 'number 4', sort: 'az' });
    const elapsed = performance.now() - started;

    expect(all).toHaveLength(5000);
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((c) => c.example?.includes('number 4'))).toBe(true);
    expect(elapsed).toBeLessThan(1500);
  });
});
