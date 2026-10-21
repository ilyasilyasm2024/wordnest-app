import * as SecureStore from 'expo-secure-store';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { createDeck } from '@/features/decks/repository';
import { getSetting } from '@/features/settings/repository';
import { createTestDb } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';
import { openSection } from '@/test-utils/settings';

let mockDb: AppDatabase;
jest.mock('@/db/DatabaseGate', () => {
  const { createElement } = jest.requireActual('react');
  const { DbProvider } = jest.requireActual('@/db/DbProvider');
  return {
    DatabaseGate: ({ children }: { children: unknown }) =>
      createElement(DbProvider, { db: mockDb }, children),
  };
});

const secure = SecureStore as unknown as { __store: Map<string, string> };
const answer = (content: string, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  );
const TRANSLATION = '{"translation":"bonjour","example":"Hello!","exampleTranslation":"Bonjour !"}';
const MODELS = {
  data: [
    { id: 'models/gemini-3.1-flash-lite' },
    { id: 'models/gemini-2.5-flash' },
    { id: 'models/gemini-3.1-pro' },
    { id: 'models/gemini-2.5-flash-preview-tts' },
  ],
};

/** Fake provider: /models lists MODELS, chat answers `content` (or fails with `status`). */
function provider(content: string, status = 200) {
  return (url: string | URL | Request) =>
    String(url).endsWith('/models')
      ? Promise.resolve(new Response(JSON.stringify(MODELS), { status: 200 }))
      : answer(content, status);
}

let fetchSpy: jest.SpyInstance;
beforeEach(() => {
  mockDb = createTestDb();
  secure.__store.clear();
  fetchSpy = jest.spyOn(global, 'fetch');
});
afterEach(() => fetchSpy.mockRestore());

async function setUpGemini(key = 'AIza_test') {
  await openSection('ai');
  await fireEvent.press(await screen.findByTestId('ai-provider-gemini'));
  await fireEvent.changeText(screen.getByTestId('ai-key-input'), key);
  await fireEvent.press(screen.getByTestId('ai-save-test'));
}

describe('AI with your own API key', () => {
  it('saves a working key in secure storage; the ✨ buttons then work without an account', async () => {
    fetchSpy.mockImplementation(provider(TRANSLATION));
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await setUpGemini();
    expect(await screen.findByTestId('ai-test-ok')).toBeOnTheScreen();
    expect(secure.__store.get('ai.ownApiKey')).toBe('AIza_test');
    expect(getSetting(mockDb, 'aiOwnKey')).toEqual({
      provider: 'gemini',
      model: 'gemini-3.1-flash-lite',
      enabled: true,
    });
    expect(JSON.stringify(getSetting(mockDb, 'aiOwnKey'))).not.toContain('AIza_test'); // key not in the DB
    expect(String(fetchSpy.mock.calls[0][0])).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/models',
    );
    const [url, init] = fetchSpy.mock.calls[1] as [string, RequestInit];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    expect(init.headers).toMatchObject({ authorization: 'Bearer AIza_test' });

    // Card editor: AI is available without signing in.
    createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
    await fireEvent.press(screen.getByTestId('tab-decks'));
    await fireEvent.press(await screen.findByText('D'));
    await fireEvent.press(await screen.findByTestId('cards-empty-action'));
    await fireEvent.changeText(await screen.findByTestId('card-term-input'), 'hello');
    await fireEvent.press(await screen.findByTestId('ai-suggest'));
    expect(await screen.findByTestId('ai-suggestion-translation')).toHaveTextContent('bonjour');
  });

  it('lists only the free models, recommended first, and the user picks one', async () => {
    fetchSpy.mockImplementation(provider(TRANSLATION));
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('ai');
    await fireEvent.press(await screen.findByTestId('ai-provider-gemini'));
    await fireEvent.changeText(screen.getByTestId('ai-key-input'), 'AIza_test');
    await fireEvent.press(screen.getByTestId('ai-load-models'));
    expect(await screen.findByTestId('ai-model-gemini-2.5-flash')).toBeOnTheScreen();
    expect(screen.getByTestId('ai-model-gemini-3.1-flash-lite')).toHaveTextContent(/recommended/);
    expect(screen.queryByTestId('ai-model-gemini-3.1-pro')).toBeNull(); // paid
    expect(screen.queryByTestId('ai-model-gemini-2.5-flash-preview-tts')).toBeNull(); // not text
    expect(screen.getByTestId('ai-model-current')).toHaveTextContent('gemini-3.1-flash-lite');
    await fireEvent.press(screen.getByTestId('ai-model-gemini-2.5-flash'));
    await fireEvent.press(screen.getByTestId('ai-save-test'));
    expect(await screen.findByTestId('ai-test-ok')).toBeOnTheScreen();
    expect(getSetting(mockDb, 'aiOwnKey')).toEqual({
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      enabled: true,
    });
  });

  it('no credit at the provider is explained, with the provider message', async () => {
    fetchSpy.mockImplementation((url: string) =>
      String(url).endsWith('/models')
        ? Promise.resolve(new Response(JSON.stringify(MODELS), { status: 200 }))
        : Promise.resolve(
            new Response(
              JSON.stringify({
                error: { code: 'insufficient_quota', message: 'You exceeded your current quota.' },
              }),
              { status: 429 },
            ),
          ),
    );
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await setUpGemini();
    expect(await screen.findByTestId('ai-test-error')).toHaveTextContent(/no credit left/);
    expect(screen.getByTestId('ai-test-detail')).toHaveTextContent(
      'You exceeded your current quota.',
    );
    expect(getSetting(mockDb, 'aiOwnKey')).toBeNull();
  });

  it('a refused key is not saved and the error is clear', async () => {
    fetchSpy.mockImplementation((url: string) =>
      String(url).endsWith('/models')
        ? Promise.resolve(new Response('{}', { status: 401 }))
        : answer('', 401),
    );
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await setUpGemini('wrong');
    expect(await screen.findByTestId('ai-test-error')).toHaveTextContent(/API key was refused/);
    expect(secure.__store.size).toBe(0);
    expect(getSetting(mockDb, 'aiOwnKey')).toBeNull();
  });

  it('Off keeps the key; turning Gemini back on works without typing it again', async () => {
    fetchSpy.mockImplementation(provider(TRANSLATION));
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await setUpGemini();
    await screen.findByTestId('ai-test-ok');

    await fireEvent.press(screen.getByTestId('ai-provider-none'));
    expect(secure.__store.get('ai.ownApiKey')).toBe('AIza_test');
    expect(getSetting(mockDb, 'aiOwnKey')).toMatchObject({ provider: 'gemini', enabled: false });
    expect(screen.getByTestId('ai-key-kept')).toBeOnTheScreen();
    expect(screen.getByTestId('section-ai-summary')).toHaveTextContent('Off');

    await fireEvent.press(screen.getByTestId('ai-provider-gemini'));
    expect(getSetting(mockDb, 'aiOwnKey')).toMatchObject({ enabled: true });
    expect(screen.queryByTestId('ai-key-input')).toBeNull(); // no need to paste it again
    expect(screen.getByTestId('ai-key-masked')).toHaveTextContent('AIza••••test');
    expect(screen.getByTestId('section-ai-summary')).toHaveTextContent('Google Gemini');
  });

  it('Edit key replaces the saved key after a successful test', async () => {
    fetchSpy.mockImplementation(provider(TRANSLATION));
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await setUpGemini();
    await screen.findByTestId('ai-test-ok');
    await fireEvent.press(screen.getByTestId('ai-key-edit'));
    await fireEvent.changeText(screen.getByTestId('ai-key-input'), 'AIza_new_key_9999');
    await fireEvent.press(screen.getByTestId('ai-save-test'));
    expect(await screen.findByTestId('ai-key-masked')).toHaveTextContent('AIza••••9999');
    expect(secure.__store.get('ai.ownApiKey')).toBe('AIza_new_key_9999');
  });

  it('Remove key deletes it from the phone after confirmation', async () => {
    fetchSpy.mockImplementation(provider(TRANSLATION));
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await setUpGemini();
    await screen.findByTestId('ai-test-ok');
    await fireEvent.press(screen.getByTestId('ai-key-remove'));
    await waitFor(() => expect(secure.__store.size).toBe(0));
    expect(getSetting(mockDb, 'aiOwnKey')).toBeNull();
    jest.restoreAllMocks();
    fetchSpy = jest.spyOn(global, 'fetch');
  });
});
