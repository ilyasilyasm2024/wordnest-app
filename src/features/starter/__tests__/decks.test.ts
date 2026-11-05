import { DECK_LANGUAGES } from '@/lib/languages';
import { normalizeForCompare } from '@/lib/text';

import { localized, STARTER_DECKS, starterItems, uniqueDeckName } from '../decks';
import { STARTER_IMAGES } from '../images';

describe.each(STARTER_DECKS.map((deck) => [deck.id, deck] as const))(
  'starter deck "%s"',
  (_id, deck) => {
    it('has titles and descriptions in English, French and Arabic', () => {
      for (const lang of ['en', 'fr', 'ar'] as const) {
        expect(deck.title[lang].trim()).not.toBe('');
        expect(deck.description[lang].trim()).not.toBe('');
      }
    });

    it('uses valid deck languages', () => {
      expect(DECK_LANGUAGES).toContain(deck.sourceLang);
      for (const lang of deck.translations) expect(DECK_LANGUAGES).toContain(lang);
    });

    it('has at least 20 cards with a term and every translation (Arabic, French, German)', () => {
      expect(deck.cards.length).toBeGreaterThanOrEqual(20);
      for (const card of deck.cards) {
        expect(card.term.trim()).not.toBe('');
        expect(card.ar.trim()).not.toBe('');
        expect(card.fr.trim()).not.toBe('');
        expect(card.de.trim()).not.toBe('');
        expect(card.tags.length).toBeGreaterThan(0);
        for (const tag of card.tags) expect(tag.trim()).not.toBe('');
      }
    });

    it('has no duplicate terms', () => {
      const terms = deck.cards.map((card) => normalizeForCompare(card.term));
      expect(new Set(terms).size).toBe(terms.length);
    });

    it('uses Arabic script for Arabic translations', () => {
      for (const card of deck.cards) expect(card.ar).toMatch(/[؀-ۿ]/);
    });
  },
);

describe('A1 starter decks', () => {
  it('has the 20 topics and the 902 official A1 words', () => {
    expect(STARTER_DECKS).toHaveLength(20);
    expect(STARTER_DECKS.reduce((n, deck) => n + deck.cards.length, 0)).toBe(902);
    expect(STARTER_DECKS.every((deck) => deck.level === 'A1')).toBe(true);
  });

  it('only names pictures that are bundled, and most words have one', () => {
    const pictures = STARTER_DECKS.flatMap((deck) => deck.cards).filter((card) => card.image);
    for (const card of pictures) expect(STARTER_IMAGES[card.image!]).toBeDefined();
    expect(pictures.length).toBeGreaterThanOrEqual(744);
  });

  it('keeps the homonym label as a note, not in the word', () => {
    const second = STARTER_DECKS.find((deck) => deck.id === 'en-a1-time')!.cards.find(
      (card) => card.term === 'second',
    );
    expect(second).toMatchObject({ notes: 'time', fr: 'seconde' });
    const items = starterItems(
      STARTER_DECKS.find((deck) => deck.id === 'en-a1-time')!,
      'fr',
    );
    expect(items.find((item) => item.input.term === 'second')?.input.notes).toBe('time');
  });
});

describe('starter helpers', () => {
  it('has unique deck ids', () => {
    const ids = STARTER_DECKS.map((deck) => deck.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('turns a deck into import items for the chosen translation language', () => {
    const deck = STARTER_DECKS[0];
    const items = starterItems(deck, 'fr');
    expect(items).toHaveLength(deck.cards.length);
    expect(items[0]).toEqual({
      line: 1,
      input: { term: deck.cards[0].term, translation: deck.cards[0].fr },
      tags: deck.cards[0].tags,
    });
  });

  it('localizes with an English fallback', () => {
    const title = { en: 'Hi', fr: 'Salut', ar: 'مرحبا' };
    expect(localized(title, 'fr')).toBe('Salut');
    expect(localized(title, 'de')).toBe('Hi');
  });

  it('finds a free deck name', () => {
    expect(uniqueDeckName('Verbs', [])).toBe('Verbs');
    expect(uniqueDeckName('Verbs', ['verbs'])).toBe('Verbs (2)');
    expect(uniqueDeckName('Verbs', ['Verbs', 'Verbs (2)'])).toBe('Verbs (3)');
  });
});
