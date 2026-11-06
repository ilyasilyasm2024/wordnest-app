import { eq } from 'drizzle-orm';

import { cards } from '@/db/schema';
import { listCards } from '@/features/cards/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { refreshStarterArticles, withoutArticle } from '../articles';
import { STARTER_DECKS } from '../decks';
import { addStarterDeck } from '../repository';

const food = STARTER_DECKS.find((deck) => deck.id === 'en-a1-food')!;

describe('withoutArticle', () => {
  it('drops French and German articles and gender marks', () => {
    expect(withoutArticle('la pomme')).toBe('pomme');
    expect(withoutArticle('l’orange (f)')).toBe('orange');
    expect(withoutArticle("l'eau (f)")).toBe('eau');
    expect(withoutArticle('les lunettes (f)')).toBe('lunettes');
    expect(withoutArticle('der Apfel')).toBe('apfel');
    expect(withoutArticle('die Leute (Pl.)')).toBe('leute');
    expect(withoutArticle('Das Brot')).toBe('brot');
    expect(withoutArticle('manger')).toBe('manger');
  });
});

describe('refreshStarterArticles', () => {
  it('gives the words of an old starter deck their articles, and leaves edited words alone', () => {
    const db = createTestDb();
    const { deck } = addStarterDeck(db, food, 'en', 'fr', 'en', fixedNow());
    const withArticle = listCards(db, deck.id).filter(
      (card) =>
        card.translation !== withoutArticle(card.translation) &&
        /^(la|le|l’)/.test(card.translation),
    );
    expect(withArticle.length).toBeGreaterThan(10);
    // As an older version added it: no articles.
    for (const card of withArticle) {
      const old = card.translation.replace(/^(la |le |l’)/, '').replace(/ \((m|f)\)$/, '');
      db.update(cards).set({ translation: old }).where(eq(cards.id, card.id)).run();
    }
    const [edited] = withArticle;
    db.update(cards)
      .set({ translation: 'ma propre traduction' })
      .where(eq(cards.id, edited.id))
      .run();

    const later = new Date(fixedNow().getTime() + 60_000);
    expect(refreshStarterArticles(db, later)).toBe(withArticle.length - 1);
    const after = new Map(listCards(db, deck.id).map((card) => [card.id, card]));
    for (const card of withArticle.slice(1)) {
      expect(after.get(card.id)?.translation).toBe(card.translation);
      expect(after.get(card.id)?.updatedAt).toEqual(later);
    }
    expect(after.get(edited.id)?.translation).toBe('ma propre traduction');
    expect(refreshStarterArticles(db, later)).toBe(0);
  });

  it('works for a deck learnt in German too (the word is the term)', () => {
    const db = createTestDb();
    const { deck } = addStarterDeck(db, food, 'de', 'ar', 'en', fixedNow());
    const apple = listCards(db, deck.id).find((card) => card.term === 'der Apfel')!;
    db.update(cards).set({ term: 'Apfel' }).where(eq(cards.id, apple.id)).run();
    expect(refreshStarterArticles(db, fixedNow())).toBe(1);
    expect(listCards(db, deck.id).find((card) => card.id === apple.id)?.term).toBe('der Apfel');
  });

  it('does not touch decks the user made', () => {
    expect(refreshStarterArticles(createTestDb(), fixedNow())).toBe(0);
  });
});
