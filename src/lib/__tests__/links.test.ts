import { feedbackMailto, PLAY_STORE_APP_URL, PLAY_STORE_URL, SUPPORT_EMAIL } from '../links';

describe('links', () => {
  it('builds a feedback email with subject and helpful details', () => {
    const url = feedbackMailto({
      subject: 'WordNest feedback',
      intro: 'Hi!',
      version: '1.0.0',
      platform: 'android',
      osVersion: '34',
      language: 'fr',
    });
    expect(url.startsWith(`mailto:${SUPPORT_EMAIL}?subject=WordNest%20feedback&body=`)).toBe(true);
    const body = decodeURIComponent(url.split('&body=')[1]);
    expect(body).toContain('Hi!');
    expect(body).toContain('WordNest 1.0.0 · android 34 · fr');
  });

  it('points to the app on Google Play', () => {
    expect(PLAY_STORE_URL).toBe(
      'https://play.google.com/store/apps/details?id=com.ilyasqb.wordnest',
    );
    expect(PLAY_STORE_APP_URL).toBe('market://details?id=com.ilyasqb.wordnest');
  });
});
