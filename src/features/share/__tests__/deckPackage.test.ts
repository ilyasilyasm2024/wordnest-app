import {
  MAX_PACKAGE_CARDS,
  PACKAGE_VERSION,
  packageFileName,
  parseDeckPackage,
  serializeDeckPackage,
  type PackageDeck,
} from '../deckPackage';

const deck: PackageDeck = {
  name: 'Kitchen',
  description: 'Things at home',
  sourceLang: 'en',
  targetLang: 'ar',
  color: '2',
  studyDirection: 'both',
};
const cards = [
  {
    term: 'knife',
    translation: 'سكين',
    transcription: '/naɪf/',
    example: 'A sharp knife.',
    exampleTranslation: 'سكين حاد.',
    notes: null,
    tags: ['tools'],
  },
  {
    term: 'cup',
    translation: 'كوب',
    transcription: null,
    example: null,
    exampleTranslation: null,
    notes: 'small',
    tags: [],
  },
];
const at = new Date('2026-10-15T10:00:00Z');

describe('deck package', () => {
  it('round-trips', () => {
    const text = serializeDeckPackage(deck, cards, at);
    expect(parseDeckPackage(text)).toEqual({
      ok: true,
      value: {
        format: 'wordnest-deck',
        version: PACKAGE_VERSION,
        exportedAt: at.toISOString(),
        deck,
        cards,
      },
    });
  });

  it('carries a version and refuses unknown future versions', () => {
    const data = JSON.parse(serializeDeckPackage(deck, cards, at));
    expect(data.version).toBe(1);
    expect(parseDeckPackage({ ...data, version: PACKAGE_VERSION + 1 })).toEqual({
      ok: false,
      error: 'newerVersion',
    });
    expect(parseDeckPackage({ ...data, version: 0 })).toEqual({ ok: false, error: 'invalid' });
    expect(parseDeckPackage({ ...data, version: '1' })).toEqual({ ok: false, error: 'invalid' });
  });

  it('says when a file is not a WordNest deck (e.g. a CSV)', () => {
    expect(parseDeckPackage('term;translation\napple;pomme')).toEqual({
      ok: false,
      error: 'notWordNest',
    });
    expect(parseDeckPackage('{"hello":1}')).toEqual({ ok: false, error: 'notWordNest' });
  });

  it('refuses damaged packages', () => {
    const data = JSON.parse(serializeDeckPackage(deck, cards, at));
    expect(parseDeckPackage({ ...data, deck: { ...deck, name: '' } }).ok).toBe(false);
    expect(parseDeckPackage({ ...data, cards: 'x' }).ok).toBe(false);
    expect(
      parseDeckPackage({ ...data, cards: new Array(MAX_PACKAGE_CARDS + 1).fill(cards[1]) }).ok,
    ).toBe(false);
  });

  it('drops incomplete words and bad tags, and defaults unknown directions', () => {
    const data = JSON.parse(serializeDeckPackage(deck, cards, at));
    const result = parseDeckPackage({
      ...data,
      deck: { ...deck, studyDirection: 'sideways' },
      cards: [
        { term: 'a', translation: '' },
        'junk',
        { term: 'b', translation: 'B', tags: [1, ' ', 'ok'] },
      ],
    });
    expect(result.ok && result.value.deck.studyDirection).toBe('forward');
    expect(result.ok && result.value.cards).toEqual([
      {
        term: 'b',
        translation: 'B',
        transcription: null,
        example: null,
        exampleTranslation: null,
        notes: null,
        tags: ['ok'],
      },
    ]);
  });

  it('file names', () => {
    expect(packageFileName('Café & Kitchen!')).toBe('Cafe-Kitchen.wordnest.json');
    expect(packageFileName('***')).toBe('deck.wordnest.json');
  });
});
