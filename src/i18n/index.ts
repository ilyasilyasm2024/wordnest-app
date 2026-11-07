import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager } from 'react-native';

import { DEFAULT_LANGUAGE, isRtlLanguage, resolveLanguage, type AppLanguage } from './language';
import ar from './locales/ar.json';
import de from './locales/de.json';
import en from './locales/en.json';
import fr from './locales/fr.json';

export const resources = {
  en: { translation: en },
  fr: { translation: fr },
  de: { translation: de },
  ar: { translation: ar },
} as const;

export function detectDeviceLanguage(): AppLanguage {
  return resolveLanguage(getLocales().map((locale) => locale.languageCode));
}

/**
 * Aligns native layout direction with the language. A direction change only takes
 * effect after an app reload — `switchLanguage` reports it.
 */
export function applyLayoutDirection(language: AppLanguage): void {
  const rtl = isRtlLanguage(language);
  I18nManager.allowRTL(rtl);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
  }
}

/**
 * Shows the app in `language` right away. Returns true when the layout direction changes too
 * (left-to-right ↔ right-to-left), which only takes effect after the app is restarted.
 */
export function switchLanguage(language: AppLanguage): boolean {
  const needsRestart = I18nManager.isRTL !== isRtlLanguage(language);
  if (i18n.language !== language) i18n.changeLanguage(language);
  applyLayoutDirection(language);
  return needsRestart;
}

/** The app's i18next instance (own instance, not the global default, so tests stay isolated). */
export const i18n = createInstance();

export function initI18n(language: AppLanguage = detectDeviceLanguage()) {
  if (!i18n.isInitialized) {
    i18n.use(initReactI18next).init({
      resources,
      lng: language,
      fallbackLng: DEFAULT_LANGUAGE,
      interpolation: { escapeValue: false },
      // Resources are bundled, so initialize synchronously: no flash of untranslated keys.
      initAsync: false,
    });
  }
  return i18n;
}

export * from './language';
