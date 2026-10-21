export type Verdict = 'correct' | 'almost' | 'wrong';

/** Arabic short vowels/tashkeel and tatweel: never required when typing. */
const ARABIC_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
/** Apostrophes are dropped (it's = its); other punctuation separates words (ice-cream = ice cream). */
const APOSTROPHES = /['’‘`´]/g;
const PUNCTUATION = /[\p{P}\p{S}]/gu;
const COMBINING_MARKS = /\p{M}/gu;

/** Case, spacing, punctuation, apostrophes and Arabic tashkeel are ignored. */
export function normalizeAnswer(text: string): string {
  return text
    .normalize('NFC')
    .replace(ARABIC_MARKS, '')
    .replace(APOSTROPHES, '')
    .replace(PUNCTUATION, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase();
}

/** Same, plus accents removed (é → e). */
function withoutAccents(text: string): string {
  return normalizeAnswer(text).normalize('NFD').replace(COMBINING_MARKS, '').normalize('NFC');
}

export function levenshtein(a: string, b: string): number {
  const previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = previous[j];
      previous[j] = Math.min(
        previous[j] + 1,
        previous[j - 1] + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return previous[b.length];
}

/** Accepted answers: "car, automobile" / "car / automobile" / "car; automobile". */
export function answerAlternatives(expected: string): string[] {
  const parts = expected
    .split(/[,/;]/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [expected.trim()];
}

/** Typo tolerance: one wrong letter for answers of 5+ letters. */
export const TYPO_MIN_LENGTH = 5;

function judge(input: string, expected: string): Verdict {
  if (normalizeAnswer(input) === normalizeAnswer(expected)) return 'correct';
  const a = withoutAccents(input);
  const b = withoutAccents(expected);
  if (a === b) return 'almost'; // only accents differ
  if (b.length >= TYPO_MIN_LENGTH && levenshtein(a, b) <= 1) return 'almost';
  return 'wrong';
}

const RANK: Record<Verdict, number> = { correct: 2, almost: 1, wrong: 0 };

/** Checks a typed answer against the expected text (any alternative counts). */
export function checkAnswer(
  input: string,
  expected: string,
): { verdict: Verdict; matched: string } {
  const alternatives = answerAlternatives(expected);
  if (!normalizeAnswer(input)) return { verdict: 'wrong', matched: alternatives[0] };
  let best = { verdict: 'wrong' as Verdict, matched: alternatives[0] };
  for (const alternative of alternatives) {
    const verdict = judge(input, alternative);
    if (RANK[verdict] > RANK[best.verdict]) best = { verdict, matched: alternative };
  }
  return best;
}

export type DiffSegment = { text: string; ok: boolean };

/**
 * Marks which letters of `expected` the user got right (character alignment, case-insensitive),
 * to show the correct spelling with the mistakes highlighted.
 */
export function diffAgainst(input: string, expected: string): DiffSegment[] {
  const a = input.toLocaleLowerCase();
  const b = expected.toLocaleLowerCase();
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  const ok: boolean[] = Array.from({ length: b.length }, () => false);
  let i = a.length;
  let j = b.length;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) {
      ok[j - 1] = true;
      i--;
      j--;
    } else if (d[i][j] === d[i - 1][j - 1] + 1) {
      i--;
      j--;
    } else if (d[i][j] === d[i - 1][j] + 1) {
      i--;
    } else {
      j--;
    }
  }
  const segments: DiffSegment[] = [];
  [...expected].forEach((char, index) => {
    const last = segments[segments.length - 1];
    if (last && last.ok === ok[index]) last.text += char;
    else segments.push({ text: char, ok: ok[index] });
  });
  return segments;
}

/** The hint after `input`: expected text up to one letter past the correctly typed prefix. */
export function nextHint(input: string, expected: string): string {
  let prefix = 0;
  while (
    prefix < input.length &&
    prefix < expected.length &&
    input[prefix].toLocaleLowerCase() === expected[prefix].toLocaleLowerCase()
  ) {
    prefix++;
  }
  return expected.slice(0, Math.min(expected.length, prefix + 1));
}
