import { DECK_LANGUAGES } from '@/lib/languages';
import { normalizeForCompare } from '@/lib/text';

import {
  allStarterTitles,
  defaultTarget,
  localized,
  STARTER_DECKS,
  STARTER_LANGUAGES,
  starterItems,
  starterPreview,
  starterTitle,
  translationLanguages,
  uniqueDeckName,
  wordIn,
} from '../decks';
import { STARTER_IMAGES } from '../images';

const deckById = (id: string) => STARTER_DECKS.find((deck) => deck.id === id)!;

describe.each(STARTER_DECKS.map((deck) => [deck.id, deck] as const))(
  'starter deck "%s"',
  (_id, deck) => {
    it('has a topic name in English, French and Arabic', () => {
      for (const lang of ['en', 'fr', 'ar'] as const) expect(deck.topic[lang].trim()).not.toBe('');
    });

    it('has at least 20 cards with the word in English, French, German and Arabic', () => {
      expect(deck.cards.length).toBeGreaterThanOrEqual(20);
      for (const card of deck.cards) {
        for (const lang of STARTER_LANGUAGES) expect(wordIn(card, lang).trim()).not.toBe('');
        expect(card.tags.length).toBeGreaterThan(0);
        for (const tag of card.tags) expect(tag.trim()).not.toBe('');
      }
    });

    it('has no duplicate English words', () => {
      const terms = deck.cards.map((card) => normalizeForCompare(card.term));
      expect(new Set(terms).size).toBe(terms.length);
    });

    it('uses Arabic script for Arabic words', () => {
      for (const card of deck.cards) expect(card.ar).toMatch(/[؀-ۿ]/);
    });

    it('tells apart words that share a spelling in the language learnt (note = English word)', () => {
      for (const source of STARTER_LANGUAGES) {
        const items = starterItems(deck, source, translationLanguages(source)[0]);
        const keys = items.map(
          (item) => `${normalizeForCompare(item.input.term)}|${item.input.notes ?? ''}`,
        );
        expect(new Set(keys).size).toBe(keys.length);
      }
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

  it('keeps the English homonym label as a note when English is learnt', () => {
    const time = deckById('en-a1-time');
    expect(time.cards.find((card) => card.term === 'second')).toMatchObject({ notes: 'time' });
    const items = starterItems(time, 'en', 'fr');
    expect(items.find((item) => item.input.term === 'second')?.input).toEqual({
      term: 'second',
      translation: 'la seconde',
      notes: 'time',
    });
  });
});

describe('languages', () => {
  it('learns in English, French, German or Arabic, all valid deck languages', () => {
    expect(STARTER_LANGUAGES).toEqual(['en', 'fr', 'de', 'ar']);
    for (const lang of STARTER_LANGUAGES) expect(DECK_LANGUAGES).toContain(lang);
  });

  it('translates into the three other languages', () => {
    expect(translationLanguages('en')).toEqual(['fr', 'de', 'ar']);
    expect(translationLanguages('ar')).toEqual(['en', 'fr', 'de']);
  });

  it('defaults the translations to the app language, else Arabic (English when learning Arabic)', () => {
    expect(defaultTarget('en', 'fr')).toBe('fr');
    expect(defaultTarget('en', 'en')).toBe('ar');
    expect(defaultTarget('ar', 'ar')).toBe('en');
    expect(defaultTarget('de', 'en')).toBe('en');
  });
});

describe('starter helpers', () => {
  it('has unique deck ids', () => {
    const ids = STARTER_DECKS.map((deck) => deck.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('turns a deck into import items in any direction', () => {
    const greetings = deckById('en-a1-greetings');
    expect(starterItems(greetings, 'en', 'fr')[0]).toEqual({
      line: 1,
      input: { term: 'hello', translation: 'Bonjour' },
      tags: ['greetings'],
    });
    expect(starterItems(greetings, 'ar', 'de')[0].input).toEqual({
      term: 'مرحبًا',
      translation: 'Hallo',
    });
    expect(starterItems(greetings, 'fr', 'en')).toHaveLength(greetings.cards.length);
  });

  it('notes the English word when two words become one in the language learnt', () => {
    const freetime = deckById('en-a1-freetime'); // film and movie are both "der Film" in German
    const films = starterItems(freetime, 'de', 'en').filter(
      (item) => item.input.term === 'der Film',
    );
    expect(films.map((item) => item.input)).toEqual([
      { term: 'der Film', translation: 'film', notes: 'film' },
      { term: 'der Film', translation: 'movie', notes: 'movie' },
    ]);
  });

  it('names the deck after the language learnt; only English says A1', () => {
    const food = deckById('en-a1-food');
    expect(starterTitle(food, 'en', 'en')).toBe('English A1 · Food & drink');
    expect(starterTitle(food, 'en', 'fr')).toBe('Anglais A1 · Nourriture et boissons');
    expect(starterTitle(food, 'de', 'en')).toBe('German · Food & drink');
    expect(starterTitle(food, 'ar', 'ar')).toBe('العربية · الطعام والشراب');
    expect(starterTitle(food, 'en', 'de')).toBe('Englisch A1 · Essen & Trinken');
    expect(allStarterTitles(food, 'fr')).toEqual([
      'French · Food & drink',
      'Français · Nourriture et boissons',
      'Französisch · Essen & Trinken',
      'الفرنسية · الطعام والشراب',
    ]);
  });

  it('previews the first words in the chosen direction', () => {
    expect(starterPreview(deckById('en-a1-greetings'), 'fr', 'en', 2)).toBe(
      'Bonjour → hello · Salut → hi',
    );
  });

  it('localizes with an English fallback', () => {
    const title = { en: 'Hi', fr: 'Salut', de: 'Hallo', ar: 'مرحبا' };
    expect(localized(title, 'fr')).toBe('Salut');
    expect(localized(title, 'de')).toBe('Hallo');
    expect(localized(title, 'es')).toBe('Hi');
  });

  it('every starter deck has its topic name in German', () => {
    for (const deck of STARTER_DECKS) expect(deck.topic.de.trim()).not.toBe('');
  });

  it('finds a free deck name', () => {
    expect(uniqueDeckName('Verbs', [])).toBe('Verbs');
    expect(uniqueDeckName('Verbs', ['verbs'])).toBe('Verbs (2)');
    expect(uniqueDeckName('Verbs', ['Verbs', 'Verbs (2)'])).toBe('Verbs (3)');
  });
});
