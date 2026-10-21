/** Languages offered for decks. Display names come from i18n: `languages.<code>`. */
export const DECK_LANGUAGES = [
  'en',
  'fr',
  'ar',
  'es',
  'de',
  'it',
  'pt',
  'nl',
  'tr',
  'ru',
  'zh',
  'ja',
] as const;

export type DeckLanguage = (typeof DECK_LANGUAGES)[number];

export function isDeckLanguage(code: string): code is DeckLanguage {
  return (DECK_LANGUAGES as readonly string[]).includes(code);
}
