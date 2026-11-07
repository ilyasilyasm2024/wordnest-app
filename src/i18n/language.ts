export const SUPPORTED_LANGUAGES = ['en', 'fr', 'de', 'ar'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: AppLanguage = 'en';

const RTL_LANGUAGES: readonly AppLanguage[] = ['ar'];

/** Picks the first supported language from the device's preferred language codes (e.g. ['fr', 'en']). */
export function resolveLanguage(preferred: readonly (string | null | undefined)[]): AppLanguage {
  for (const code of preferred) {
    const base = code?.toLowerCase().split(/[-_]/)[0];
    const match = SUPPORTED_LANGUAGES.find((lang) => lang === base);
    if (match) return match;
  }
  return DEFAULT_LANGUAGE;
}

export function isRtlLanguage(language: AppLanguage): boolean {
  return RTL_LANGUAGES.includes(language);
}

/** What the user picked in Settings: follow the device, or a fixed language. */
export const LANGUAGE_PREFERENCES = ['system', ...SUPPORTED_LANGUAGES] as const;
export type LanguagePreference = (typeof LANGUAGE_PREFERENCES)[number];

/** The language to show for a preference ("system" follows the device language). */
export function languageFor(
  preference: LanguagePreference,
  deviceLanguage: AppLanguage,
): AppLanguage {
  return preference === 'system' ? deviceLanguage : preference;
}
