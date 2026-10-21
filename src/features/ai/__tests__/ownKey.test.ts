import { settings } from '@/db/schema';
import { getSetting, setSetting } from '@/features/settings/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { aiErrorFromProvider, createDirectAi } from '../client';
import {
  freeGeminiModels,
  isValidOwnKeySettings,
  maskKey,
  OWN_KEY_PROVIDERS,
  ownKeyConfig,
} from '../ownKey';
import { ProviderError } from '../../../../supabase/functions/ai-assist/providers';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const request = {
  action: 'suggestTranslation' as const,
  term: 'apple',
  sourceLang: 'en',
  targetLang: 'fr',
};

describe('own API key providers', () => {
  it('have unique ids, https endpoints and a default model', () => {
    const ids = OWN_KEY_PROVIDERS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const provider of OWN_KEY_PROVIDERS) {
      expect(provider.baseUrl).toMatch(/^https:\/\//);
      expect(provider.keyUrl).toMatch(/^https:\/\//);
      expect(provider.model).not.toBe('');
    }
  });

  it('builds the call config for Gemini (OpenAI-compatible endpoint)', () => {
    expect(ownKeyConfig('gemini', ' k ', '')).toEqual({
      kind: 'openai-compatible',
      apiKey: 'k',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      model: 'gemini-3.1-flash-lite',
    });
    expect(ownKeyConfig('gemini', 'k', 'gemini-2.5-flash').model).toBe('gemini-2.5-flash');
  });

  it('offers only free-tier Gemini models, recommended first', () => {
    expect(
      freeGeminiModels([
        'gemini-2.5-pro',
        'gemini-3.1-pro-preview',
        'gemini-2.5-flash',
        'gemini-2.5-flash-image',
        'gemini-2.5-flash-preview-tts',
        'gemini-2.5-flash-lite',
        'gemini-3.1-flash-lite',
        'gemini-live-2.5-flash',
        'text-embedding-004',
        'gemma-3-27b-it',
      ]),
    ).toEqual(['gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash']);
  });

  it('validates the stored settings (no key in there)', () => {
    expect(isValidOwnKeySettings({ provider: 'gemini', model: 'm' })).toBe(true);
    expect(isValidOwnKeySettings({ provider: 'gemini', model: 'm', enabled: false })).toBe(true);
    expect(isValidOwnKeySettings({ provider: 'gemini', model: 'm', enabled: 'no' })).toBe(false);
    expect(maskKey('AIzaSyABCDEF1234')).toBe('AIza••••1234');
    expect(maskKey('short')).toBe('••••');
    expect(isValidOwnKeySettings({ provider: 'nope', model: 'm' })).toBe(false);
    expect(isValidOwnKeySettings({ provider: 'groq', model: 'm' })).toBe(false);
    expect(isValidOwnKeySettings({ provider: 'gemini', model: ' ' })).toBe(false);
    const db = createTestDb();
    expect(getSetting(db, 'aiOwnKey')).toBeNull();
    setSetting(db, 'aiOwnKey', { provider: 'gemini', model: 'm' }, fixedNow());
    expect(getSetting(db, 'aiOwnKey')).toEqual({ provider: 'gemini', model: 'm' });
    db.update(settings).set({ value: '{"provider":"evil"}' }).run();
    expect(getSetting(db, 'aiOwnKey')).toBeNull();
  });
});

describe('direct AI (own key)', () => {
  const config = ownKeyConfig('gemini', 'k', 'm');

  it('calls the provider and parses the answer', async () => {
    const fetchFn = jest.fn(async () =>
      json({
        choices: [
          { message: { content: '{"translation":"pomme","example":"","exampleTranslation":""}' } },
        ],
      }),
    );
    expect(await createDirectAi(config, fetchFn).ask(request)).toEqual({
      ok: true,
      value: {
        action: 'suggestTranslation',
        translation: 'pomme',
        example: '',
        exampleTranslation: '',
      },
    });
  });

  it.each([
    [401, 'invalidKey'],
    [403, 'invalidKey'],
    [404, 'invalidModel'],
    [429, 'rateLimited'],
    [500, 'unavailable'],
  ])('HTTP %i → %s', async (status, error) => {
    expect(await createDirectAi(config, async () => json({}, status)).ask(request)).toEqual({
      ok: false,
      error,
    });
  });

  it('no credit / billing is told apart from a rate limit (OpenAI insufficient_quota, xAI credits)', async () => {
    const quota = async () =>
      json(
        { error: { code: 'insufficient_quota', message: 'You exceeded your current quota' } },
        429,
      );
    expect(await createDirectAi(config, quota).ask(request)).toEqual({
      ok: false,
      error: 'noCredit',
      detail: 'You exceeded your current quota',
    });
    const credits = async () => json({ error: 'Your team has no credits. Purchase credits.' }, 403);
    expect(await createDirectAi(config, credits).ask(request)).toMatchObject({
      ok: false,
      error: 'noCredit',
    });
    const badModel = async () =>
      json({ error: { message: 'The model `grok-3-mini` does not exist' } }, 400);
    expect(await createDirectAi(config, badModel).ask(request)).toMatchObject({
      ok: false,
      error: 'invalidModel',
    });
  });

  it('network failures and unreadable answers', async () => {
    const offline = async () => Promise.reject(new TypeError('Network request failed'));
    expect(await createDirectAi(config, offline).ask(request)).toEqual({
      ok: false,
      error: 'network',
    });
    const chatty = async () => json({ choices: [{ message: { content: 'Sorry!' } }] });
    expect(await createDirectAi(config, chatty).ask(request)).toEqual({
      ok: false,
      error: 'badOutput',
    });
    expect(aiErrorFromProvider(new ProviderError(0))).toBe('badOutput');
  });
});
