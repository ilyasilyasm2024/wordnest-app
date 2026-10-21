/** Public privacy policy (GitHub Pages) — also the URL set in Google Play Console. */
export const PRIVACY_POLICY_URL = 'https://ilyasilyasm2024.github.io/wordnest-privacy/';

export const SUPPORT_EMAIL = 'ilyas.qb.dev@gmail.com';

export const ANDROID_PACKAGE = 'com.ilyasqb.wordnest';
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
/** Opens the Play Store app directly on Android (falls back to PLAY_STORE_URL). */
export const PLAY_STORE_APP_URL = `market://details?id=${ANDROID_PACKAGE}`;

/**
 * A "mailto:" link to the support address with a subject and the details that help answer
 * (app version, phone system, app language). The user writes their message above them.
 */
export function feedbackMailto(info: {
  subject: string;
  intro: string;
  version: string;
  platform: string;
  osVersion: string;
  language: string;
}): string {
  const body =
    `${info.intro}\n\n\n— — —\n` +
    `WordNest ${info.version} · ${info.platform} ${info.osVersion} · ${info.language}`;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(info.subject)}&body=${encodeURIComponent(body)}`;
}
