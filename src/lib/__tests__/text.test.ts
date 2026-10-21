import { emptyToNull, foldForSearch, normalizeForCompare } from '../text';

describe('normalizeForCompare', () => {
  it.each([
    ['  Apple ', 'apple'],
    ['ICE   cream', 'ice cream'],
    ['ice\tcream\n', 'ice cream'],
    ['تفاحة', 'تفاحة'],
    ['Éclair', 'éclair'],
  ])('%j → %j', (input, expected) => {
    expect(normalizeForCompare(input)).toBe(expected);
  });
});

describe('emptyToNull', () => {
  it.each([
    [null, null],
    [undefined, null],
    ['', null],
    ['   ', null],
    [' hi ', 'hi'],
  ])('%j → %j', (input, expected) => {
    expect(emptyToNull(input)).toBe(expected);
  });
});

describe('foldForSearch', () => {
  it.each([
    ['Éclair', 'eclair'],
    ['  CAFÉ  au   lait ', 'cafe au lait'],
    ['كِتَابٌ', 'كتاب'],
    ['كتـــاب', 'كتاب'],
    ['Straße', 'straße'],
  ])('%j → %j', (input, expected) => {
    expect(foldForSearch(input)).toBe(expected);
  });
});
