import {
  CARD_LONG_TEXT_MAX_LENGTH,
  CARD_TEXT_MAX_LENGTH,
  isValidCard,
  normalizeCardInput,
  validateCardInput,
} from '../validation';

const valid = { term: 'apple', translation: 'تفاحة' };

describe('validateCardInput', () => {
  it('accepts term + translation only', () => {
    expect(validateCardInput(valid)).toEqual({});
    expect(isValidCard(validateCardInput(valid))).toBe(true);
  });

  it('requires a non-blank term and translation', () => {
    expect(validateCardInput({ term: ' ', translation: '' })).toEqual({
      term: 'required',
      translation: 'required',
    });
  });

  it('limits term and translation length (after trim)', () => {
    const max = 'a'.repeat(CARD_TEXT_MAX_LENGTH);
    expect(validateCardInput({ term: ` ${max} `, translation: max })).toEqual({});
    expect(validateCardInput({ term: `${max}a`, translation: `${max}a` })).toEqual({
      term: 'tooLong',
      translation: 'tooLong',
    });
  });

  it('limits optional fields', () => {
    const tooLong = 'a'.repeat(CARD_LONG_TEXT_MAX_LENGTH + 1);
    expect(
      validateCardInput({
        ...valid,
        transcription: 'a'.repeat(CARD_TEXT_MAX_LENGTH + 1),
        example: tooLong,
        exampleTranslation: tooLong,
        notes: tooLong,
      }),
    ).toEqual({
      transcription: 'tooLong',
      example: 'tooLong',
      exampleTranslation: 'tooLong',
      notes: 'tooLong',
    });
    expect(validateCardInput({ ...valid, example: null, notes: undefined })).toEqual({});
  });
});

describe('normalizeCardInput', () => {
  it('trims and nulls blank optional fields', () => {
    expect(
      normalizeCardInput({ term: ' apple ', translation: ' تفاحة ', example: ' ', notes: ' n ' }),
    ).toEqual({
      term: 'apple',
      translation: 'تفاحة',
      transcription: null,
      example: null,
      exampleTranslation: null,
      notes: 'n',
      imageUri: null,
    });
  });

  it('keeps transcription, example translation and image, trimmed', () => {
    expect(
      normalizeCardInput({
        term: 'apple',
        translation: 'pomme',
        transcription: ' /ˈæp.əl/ ',
        exampleTranslation: ' Je mange une pomme. ',
        imageUri: 'file:///doc/card-images/a.jpg',
      }),
    ).toMatchObject({
      transcription: '/ˈæp.əl/',
      exampleTranslation: 'Je mange une pomme.',
      imageUri: 'file:///doc/card-images/a.jpg',
    });
  });
});
