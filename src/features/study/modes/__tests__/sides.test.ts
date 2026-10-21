import { cardSides } from '../sides';

const card = { term: 'apple', translation: 'تفاحة' };
const langs = { sourceLang: 'en', targetLang: 'ar' };

describe('cardSides', () => {
  it('recognition forward: term → translation', () => {
    expect(cardSides(card, 'forward', langs)).toEqual({
      prompt: 'apple',
      answer: 'تفاحة',
      promptLang: 'en',
      answerLang: 'ar',
      answerIsTerm: false,
    });
  });

  it('recognition reverse: translation → term', () => {
    expect(cardSides(card, 'reverse', langs)).toMatchObject({
      prompt: 'تفاحة',
      answer: 'apple',
      promptLang: 'ar',
      answerLang: 'en',
      answerIsTerm: true,
    });
  });

  it('production forward: translation → type the term; reverse flips', () => {
    expect(cardSides(card, 'forward', langs, 'production')).toMatchObject({
      prompt: 'تفاحة',
      answer: 'apple',
    });
    expect(cardSides(card, 'reverse', langs, 'production')).toMatchObject({
      prompt: 'apple',
      answer: 'تفاحة',
    });
  });
});
