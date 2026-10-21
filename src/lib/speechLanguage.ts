/** Speech (BCP 47) locale for each deck language. */
const SPEECH_LOCALES: Record<string, string> = {
  en: 'en-US',
  fr: 'fr-FR',
  ar: 'ar-SA',
  es: 'es-ES',
  de: 'de-DE',
  it: 'it-IT',
  pt: 'pt-PT',
  nl: 'nl-NL',
  tr: 'tr-TR',
  ru: 'ru-RU',
  zh: 'zh-CN',
  ja: 'ja-JP',
};

export function toSpeechLanguage(code: string): string {
  return SPEECH_LOCALES[code] ?? code;
}

/** Whether a voice locale (e.g. "fr-CA", "ar_EG") speaks the deck language `code`. */
export function voiceMatches(voiceLanguage: string, code: string): boolean {
  return voiceLanguage.toLowerCase().split(/[-_]/)[0] === code.toLowerCase();
}

export const SPEECH_RATES = { slow: 0.75, normal: 1, fast: 1.25 } as const;
export type SpeechRate = keyof typeof SPEECH_RATES;
/** Rate used by the Listening mode's "slow" replay. */
export const SLOW_REPLAY_RATE = 0.5;
