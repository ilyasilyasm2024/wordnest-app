import { buildPrompt } from '../logic';
import {
  callProvider,
  DEFAULT_ANTHROPIC_MODEL,
  listModels,
  pickModel,
  providerFromEnv,
} from '../providers';

const env = (values: Record<string, string>) => (name: string) => values[name];
const prompt = buildPrompt({
  action: 'suggestTranslation',
  term: 'apple',
  sourceLang: 'en',
  targetLang: 'fr',
});
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('providerFromEnv', () => {
  it('defaults to Claude with the default model', () => {
    expect(providerFromEnv(env({ ANTHROPIC_API_KEY: 'k' }))).toEqual({
      kind: 'anthropic',
      apiKey: 'k',
      model: DEFAULT_ANTHROPIC_MODEL,
    });
  });

  it('supports any OpenAI-compatible API (e.g. Grok, Gemini, Groq)', () => {
    expect(
      providerFromEnv(
        env({
          AI_PROVIDER: 'openai-compatible',
          AI_API_KEY: 'k',
          AI_BASE_URL: 'https://api.x.ai/v1/',
          AI_MODEL: 'm',
        }),
      ),
    ).toEqual({
      kind: 'openai-compatible',
      apiKey: 'k',
      baseUrl: 'https://api.x.ai/v1',
      model: 'm',
    });
  });

  it('is null when something required is missing', () => {
    expect(providerFromEnv(env({}))).toBeNull();
    expect(providerFromEnv(env({ AI_PROVIDER: 'openai-compatible', AI_API_KEY: 'k' }))).toBeNull();
    expect(providerFromEnv(env({ AI_PROVIDER: 'other', AI_API_KEY: 'k' }))).toBeNull();
  });
});

describe('callProvider', () => {
  it('Claude: Messages API', async () => {
    const fetchFn = jest.fn(async () => json({ content: [{ type: 'text', text: '{"a":1}' }] }));
    const text = await callProvider(
      { kind: 'anthropic', apiKey: 'k', model: 'm' },
      prompt,
      fetchFn,
    );
    expect(text).toBe('{"a":1}');
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(init.headers).toMatchObject({ 'x-api-key': 'k' });
    expect(JSON.parse(String(init.body))).toMatchObject({ model: 'm', system: prompt.system });
  });

  it('OpenAI-compatible: chat completions with a system message', async () => {
    const fetchFn = jest.fn(async () => json({ choices: [{ message: { content: '{"b":2}' } }] }));
    const text = await callProvider(
      { kind: 'openai-compatible', apiKey: 'k', baseUrl: 'https://api.x.ai/v1', model: 'grok' },
      prompt,
      fetchFn,
    );
    expect(text).toBe('{"b":2}');
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.x.ai/v1/chat/completions');
    expect(init.headers).toMatchObject({ authorization: 'Bearer k' });
    expect(JSON.parse(String(init.body)).messages[0]).toEqual({
      role: 'system',
      content: prompt.system,
    });
  });

  it('throws on HTTP errors or empty answers', async () => {
    const config = {
      kind: 'openai-compatible' as const,
      apiKey: 'k',
      baseUrl: 'https://x',
      model: 'm',
    };
    await expect(callProvider(config, prompt, async () => json({}, 429))).rejects.toThrow('429');
    await expect(callProvider(config, prompt, async () => json({ choices: [] }))).rejects.toThrow();
  });
});

describe('listModels / pickModel', () => {
  it('lists chat models of an OpenAI-compatible key (drops embeddings, audio, images; strips models/)', async () => {
    const fetchFn = jest.fn(async () =>
      json({
        data: [
          { id: 'grok-4' },
          { id: 'grok-4-mini' },
          { id: 'text-embedding-3-small' },
          { id: 'whisper-1' },
          { id: 'models/gemini-2.5-flash' },
          { id: 'grok-4' },
        ],
      }),
    );
    const ids = await listModels(
      { kind: 'openai-compatible', apiKey: 'k', baseUrl: 'https://api.x.ai/v1', model: 'x' },
      fetchFn,
    );
    expect(ids).toEqual(['gemini-2.5-flash', 'grok-4', 'grok-4-mini']);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.x.ai/v1/models');
    expect(init.headers).toMatchObject({ authorization: 'Bearer k' });
  });

  it('Claude lists models with its own headers', async () => {
    const fetchFn = jest.fn(async () => json({ data: [{ id: 'claude-haiku-5-5' }] }));
    expect(await listModels({ kind: 'anthropic', apiKey: 'k', model: 'x' }, fetchFn)).toEqual([
      'claude-haiku-5-5',
    ]);
    const [url] = fetchFn.mock.calls[0] as unknown as [string];
    expect(url).toMatch(/^https:\/\/api\.anthropic\.com\/v1\/models/);
  });

  it('turns failures into ProviderError with the provider code and message', async () => {
    const fetchFn = async () =>
      json(
        { error: { code: 'insufficient_quota', message: 'You exceeded your current quota.' } },
        429,
      );
    await expect(
      listModels(
        { kind: 'openai-compatible', apiKey: 'k', baseUrl: 'https://x', model: 'm' },
        fetchFn,
      ),
    ).rejects.toMatchObject({
      status: 429,
      code: 'insufficient_quota',
      detail: 'You exceeded your current quota.',
    });
  });

  it('picks the preferred model, else a small fast one, else the first', () => {
    expect(pickModel(['a', 'b'], 'b')).toBe('b');
    expect(pickModel(['grok-4', 'grok-4-mini', 'grok-4-mini-thinking'], 'grok-3-mini')).toBe(
      'grok-4-mini',
    );
    expect(pickModel(['big-model'], 'x')).toBe('big-model');
    expect(pickModel([], 'x')).toBeNull();
  });
});
