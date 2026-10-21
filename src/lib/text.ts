/** Normalizes text for comparisons: trims, collapses inner whitespace, lowercases (locale-aware). */
export function normalizeForCompare(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

/** Trims and turns blank optional text into null. */
export function emptyToNull(text: string | null | undefined): string | null {
  const trimmed = text?.trim();
  return trimmed ? trimmed : null;
}

const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const COMBINING_MARKS = /\p{M}/gu;

/**
 * Search key: lowercase, accents and Arabic tashkeel removed, spaces collapsed.
 * "Éclair" → "eclair", "كِتَاب" → "كتاب".
 */
export function foldForSearch(text: string): string {
  return text
    .replace(ARABIC_MARKS, '')
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .normalize('NFC')
    .toLocaleLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}
