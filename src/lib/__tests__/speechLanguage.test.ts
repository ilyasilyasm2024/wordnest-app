import { DECK_LANGUAGES } from '../languages';
import { toSpeechLanguage, voiceMatches } from '../speechLanguage';

describe('speech languages', () => {
  it('maps every deck language to a BCP 47 locale', () => {
    for (const code of DECK_LANGUAGES) {
      expect(toSpeechLanguage(code)).toMatch(new RegExp(`^${code}-[A-Z]{2}$`));
    }
    expect(toSpeechLanguage('xx')).toBe('xx');
  });

  it('matches voices by base language', () => {
    expect(voiceMatches('fr-CA', 'fr')).toBe(true);
    expect(voiceMatches('ar_EG', 'ar')).toBe(true);
    expect(voiceMatches('en-US', 'fr')).toBe(false);
  });
});
