import {
  answerAlternatives,
  checkAnswer,
  diffAgainst,
  levenshtein,
  nextHint,
  normalizeAnswer,
} from '../checkAnswer';

const verdict = (input: string, expected: string) => checkAnswer(input, expected).verdict;

describe('normalizeAnswer', () => {
  it('ignores case, extra spaces and punctuation', () => {
    expect(normalizeAnswer('  Hello,   World!  ')).toBe('hello world');
  });

  it('ignores Arabic tashkeel and tatweel', () => {
    expect(normalizeAnswer('كِتَابٌ')).toBe('كتاب');
    expect(normalizeAnswer('كتـــاب')).toBe('كتاب');
  });
});

describe('checkAnswer', () => {
  it.each([
    ['apple', 'apple'],
    ['Apple ', 'apple'],
    ['  ice   cream ', 'Ice cream'],
    ['ice-cream', 'ice cream'],
    ["it's", 'its'],
    ['كتاب', 'كِتَابٌ'],
  ])('%j is correct for %j', (input, expected) => {
    expect(verdict(input, expected)).toBe('correct');
  });

  it('accepts any alternative separated by , / ;', () => {
    for (const input of ['car', 'automobile', 'auto']) {
      expect(verdict(input, 'car, automobile / auto')).toBe('correct');
    }
    expect(checkAnswer('auto', 'car; auto').matched).toBe('auto');
  });

  it('accent-only differences are "almost"', () => {
    expect(verdict('cafe', 'café')).toBe('almost');
    expect(verdict('ecole', 'école')).toBe('almost');
  });

  it('one typo in a word of 5+ letters is "almost"', () => {
    expect(verdict('aple', 'apple')).toBe('almost'); // missing letter
    expect(verdict('applle', 'apple')).toBe('almost'); // extra letter
    expect(verdict('appke', 'apple')).toBe('almost'); // wrong letter
  });

  it('no typo tolerance for short words, and two typos are wrong', () => {
    expect(verdict('cot', 'cat')).toBe('wrong');
    expect(verdict('apl', 'apple')).toBe('wrong');
    expect(verdict('aplle', 'apple')).toBe('almost');
    expect(verdict('banana', 'apple')).toBe('wrong');
  });

  it('empty or blank input is wrong', () => {
    expect(verdict('', 'apple')).toBe('wrong');
    expect(verdict('   ', 'apple')).toBe('wrong');
    expect(verdict('?!', 'apple')).toBe('wrong');
  });

  it('prefers a correct alternative over an almost one', () => {
    expect(checkAnswer('cafe', 'café, cafe')).toEqual({ verdict: 'correct', matched: 'cafe' });
  });
});

describe('helpers', () => {
  it('answerAlternatives splits and trims', () => {
    expect(answerAlternatives(' a , b/c; ')).toEqual(['a', 'b', 'c']);
    expect(answerAlternatives('solo')).toEqual(['solo']);
  });

  it('levenshtein distance', () => {
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('same', 'same')).toBe(0);
  });

  it('diffAgainst marks the letters of the answer the user got right', () => {
    // One of the two p's is missing (either alignment is right).
    const segments = diffAgainst('aple', 'apple');
    expect(segments.map((s) => s.text).join('')).toBe('apple');
    expect(segments.filter((s) => !s.ok)).toEqual([{ text: 'p', ok: false }]);
    expect(diffAgainst('appke', 'apple')).toEqual([
      { text: 'app', ok: true },
      { text: 'l', ok: false },
      { text: 'e', ok: true },
    ]);
    expect(diffAgainst('APPLE', 'apple')).toEqual([{ text: 'apple', ok: true }]);
    expect(diffAgainst('', 'hi')).toEqual([{ text: 'hi', ok: false }]);
  });

  it('nextHint reveals one more letter after the correct prefix', () => {
    expect(nextHint('', 'apple')).toBe('a');
    expect(nextHint('a', 'apple')).toBe('ap');
    expect(nextHint('Ap', 'apple')).toBe('app');
    expect(nextHint('axx', 'apple')).toBe('ap');
    expect(nextHint('apple', 'apple')).toBe('apple');
  });
});
