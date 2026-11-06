import { DECK_LANGUAGES } from '../languages';
import { speechLanguageFor, toSpeechLanguage, voiceMatches } from '../speechLanguage';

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

describe('speechLanguageFor', () => {
  it('Android gets the bare language (its locale builder refuses "fr-FR")', () => {
    expect(speechLanguageFor('fr', 'android')).toBe('fr');
    expect(speechLanguageFor('de', 'android')).toBe('de');
    expect(speechLanguageFor('ar', 'android')).toBe('ar');
    expect(speechLanguageFor('xx', 'android')).toBe('xx');
  });

  it('iOS gets the full locale', () => {
    expect(speechLanguageFor('fr', 'ios')).toBe('fr-FR');
    expect(speechLanguageFor('ar', 'ios')).toBe('ar-SA');
  });
});
