import {
  DECK_NAME_MAX_LENGTH,
  isValid,
  normalizeDeckInput,
  validateDeckInput,
} from '../validation';

const valid = { name: 'English – Basics', sourceLang: 'en', targetLang: 'ar' };

describe('validateDeckInput', () => {
  it('accepts a valid deck', () => {
    expect(validateDeckInput(valid)).toEqual({});
    expect(isValid(validateDeckInput(valid))).toBe(true);
  });

  it.each(['', '   ', '\n\t'])('requires a non-blank name (%j)', (name) => {
    expect(validateDeckInput({ ...valid, name }).name).toBe('required');
  });

  it('accepts a name of exactly the max length and rejects one char more', () => {
    expect(validateDeckInput({ ...valid, name: 'a'.repeat(DECK_NAME_MAX_LENGTH) })).toEqual({});
    expect(validateDeckInput({ ...valid, name: 'a'.repeat(DECK_NAME_MAX_LENGTH + 1) }).name).toBe(
      'tooLong',
    );
  });

  it('measures the name after trimming', () => {
    expect(
      validateDeckInput({ ...valid, name: `  ${'a'.repeat(DECK_NAME_MAX_LENGTH)}  ` }),
    ).toEqual({});
  });

  it('rejects identical source and target languages', () => {
    expect(validateDeckInput({ ...valid, targetLang: 'en' }).targetLang).toBe('sameAsSource');
  });

  it('reports several errors at once', () => {
    expect(validateDeckInput({ name: '', sourceLang: 'fr', targetLang: 'fr' })).toEqual({
      name: 'required',
      targetLang: 'sameAsSource',
    });
  });
});

describe('normalizeDeckInput', () => {
  it('trims the name and turns a blank description into null', () => {
    expect(normalizeDeckInput({ ...valid, name: '  Hi  ', description: '   ' })).toMatchObject({
      name: 'Hi',
      description: null,
    });
  });

  it('keeps a real description, trimmed', () => {
    expect(normalizeDeckInput({ ...valid, description: ' Travel words ' }).description).toBe(
      'Travel words',
    );
  });
});
