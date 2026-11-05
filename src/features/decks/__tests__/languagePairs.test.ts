import { filterByPair, languagePairs, pairKey } from '../languagePairs';

const deck = (id: string, sourceLang: string, targetLang: string) => ({
  id,
  sourceLang,
  targetLang,
});
const decks = [
  deck('a', 'en', 'fr'),
  deck('b', 'ar', 'en'),
  deck('c', 'en', 'fr'),
  deck('d', 'fr', 'en'),
];

describe('languagePairs', () => {
  it('lists each source → target pair once, most decks first, then in deck order', () => {
    expect(languagePairs(decks)).toEqual([
      { key: 'en>fr', sourceLang: 'en', targetLang: 'fr', count: 2 },
      { key: 'ar>en', sourceLang: 'ar', targetLang: 'en', count: 1 },
      { key: 'fr>en', sourceLang: 'fr', targetLang: 'en', count: 1 },
    ]);
  });

  it('keeps both directions apart (en → fr is not fr → en)', () => {
    expect(pairKey(deck('x', 'en', 'fr'))).not.toBe(pairKey(deck('y', 'fr', 'en')));
  });

  it('is empty without decks', () => {
    expect(languagePairs([])).toEqual([]);
  });
});

describe('filterByPair', () => {
  it('keeps only the decks of the chosen pair, in order', () => {
    expect(filterByPair(decks, 'en>fr').map((d) => d.id)).toEqual(['a', 'c']);
    expect(filterByPair(decks, 'fr>en').map((d) => d.id)).toEqual(['d']);
  });

  it('All (null) keeps every deck', () => {
    expect(filterByPair(decks, null).map((d) => d.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('falls back to every deck when no deck has the pair any more (e.g. it was deleted)', () => {
    expect(filterByPair(decks, 'de>en').map((d) => d.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});
