import {
  DEFAULT_LANGUAGE,
  isRtlLanguage,
  LANGUAGE_PREFERENCES,
  languageFor,
  resolveLanguage,
  SUPPORTED_LANGUAGES,
} from '../language';

describe('resolveLanguage', () => {
  it('returns the first supported language', () => {
    expect(resolveLanguage(['es', 'fr', 'en'])).toBe('fr');
    expect(resolveLanguage(['de-DE', 'en'])).toBe('de');
    expect(resolveLanguage(['de_AT'])).toBe('de');
  });

  it('ignores region and case', () => {
    expect(resolveLanguage(['AR-MA'])).toBe('ar');
    expect(resolveLanguage(['fr_CA'])).toBe('fr');
  });

  it('falls back to the default language', () => {
    expect(resolveLanguage(['es', null, undefined])).toBe(DEFAULT_LANGUAGE);
    expect(resolveLanguage([])).toBe(DEFAULT_LANGUAGE);
  });
});

describe('isRtlLanguage', () => {
  it('is true only for Arabic', () => {
    expect(isRtlLanguage('ar')).toBe(true);
    expect(isRtlLanguage('en')).toBe(false);
    expect(isRtlLanguage('fr')).toBe(false);
    expect(isRtlLanguage('de')).toBe(false);
  });
});

describe('language preference', () => {
  it('follows the device for "system", otherwise uses the choice', () => {
    expect(languageFor('system', 'fr')).toBe('fr');
    expect(languageFor('ar', 'fr')).toBe('ar');
    expect(languageFor('en', 'ar')).toBe('en');
  });

  it('offers system plus every supported language', () => {
    expect(LANGUAGE_PREFERENCES).toEqual(['system', ...SUPPORTED_LANGUAGES]);
  });
});
