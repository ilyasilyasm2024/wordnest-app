/**
 * Model providers for ai-assist (no Deno APIs: tested in Jest). Chosen with Supabase secrets:
 *   AI_PROVIDER=anthropic (default) → ANTHROPIC_API_KEY, optional AI_MODEL
 *   AI_PROVIDER=openai-compatible   → AI_API_KEY, AI_BASE_URL, AI_MODEL
 *     works with xAI Grok, Google Gemini, Groq, OpenRouter, OpenAI, Mistral…
 */
import type { Prompt } from './logic.ts';

export type ProviderConfig =
  | { kind: 'anthropic'; apiKey: string; model: string }
  | { kind: 'openai-compatible'; apiKey: string; baseUrl: string; model: string };

type Env = (name: string) => string | undefined;

export const DEFAULT_ANTHROPIC_MODEL = 'claude-haiku-5-5';

/** Reads the provider from secrets; null when something required is missing. */
export function providerFromEnv(env: Env): ProviderConfig | null {
  const kind = env('AI_PROVIDER') ?? 'anthropic';
  if (kind === 'anthropic') {
    const apiKey = env('ANTHROPIC_API_KEY');
    return apiKey ? { kind, apiKey, model: env('AI_MODEL') ?? DEFAULT_ANTHROPIC_MODEL } : null;
  }
  if (kind === 'openai-compatible') {
    const apiKey = env('AI_API_KEY');
    const baseUrl = env('AI_BASE_URL')?.replace(/\/+$/, '');
    const model = env('AI_MODEL');
    return apiKey && baseUrl && model ? { kind, apiKey, baseUrl, model } : null;
  }
  return null;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/**
 * A failed model call: HTTP `status` (0 when the answer had no text), plus the provider's own
 * error `code` and `detail` message when it sent one (e.g. OpenAI `insufficient_quota`).
 */
export class ProviderError extends Error {
  constructor(
    public readonly status: number,
    public readonly code = '',
    public readonly detail = '',
  ) {
    super(`Model call failed: ${status}${code ? ` (${code})` : ''}`);
  }
}

/** Builds a ProviderError from a failed response, reading the usual error body shapes. */
export async function providerError(response: Response): Promise<ProviderError> {
  const body = (await response.json().catch(() => null)) as unknown;
  const error = Array.isArray(body) ? body[0]?.error : (body as { error?: unknown } | null)?.error;
  const record = (typeof error === 'object' && error !== null ? error : {}) as Record<
    string,
    unknown
  >;
  const code = String(record.code ?? record.type ?? record.status ?? '');
  const detail = String(record.message ?? (typeof error === 'string' ? error : '')).slice(0, 300);
  return new ProviderError(response.status, code, detail);
}

const NOT_CHAT =
  /embed|tts|whisper|dall-e|image|audio|moderation|realtime|transcri|search|rerank|guard|vision-preview|babbage|davinci|veo|imagen|lyria|aqa/i;

/** Model ids this key can use for chat (best guess: drops embedding / audio / image models). */
export async function listModels(config: ProviderConfig, fetchFn: Fetch): Promise<string[]> {
  const response =
    config.kind === 'anthropic'
      ? await fetchFn('https://api.anthropic.com/v1/models?limit=100', {
          method: 'GET',
          headers: { 'x-api-key': config.apiKey, 'anthropic-version': '2023-06-01' },
        })
      : await fetchFn(`${config.baseUrl}/models`, {
          method: 'GET',
          headers: { authorization: `Bearer ${config.apiKey}` },
        });
  if (!response.ok) throw await providerError(response);
  const data = (await response.json()) as { data?: { id?: unknown }[] };
  const ids = (data.data ?? [])
    .map((model) => (typeof model.id === 'string' ? model.id.replace(/^models\//, '') : ''))
    .filter((id) => id && !NOT_CHAT.test(id));
  return [...new Set(ids)].sort();
}

/** A sensible model from a list: the preferred one if available, else a small/fast one. */
export function pickModel(models: readonly string[], preferred: string): string | null {
  if (models.includes(preferred)) return preferred;
  return (
    models.find(
      (id) => /flash|mini|haiku|instant|8b|small|fast/i.test(id) && !/think|reason/i.test(id),
    ) ??
    models[0] ??
    null
  );
}

/** Calls the configured model and returns its text; throws on any failure. */
export async function callProvider(config: ProviderConfig, prompt: Prompt, fetchFn: Fetch) {
  if (config.kind === 'anthropic') {
    const response = await fetchFn('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': config.apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: prompt.maxTokens,
        system: prompt.system,
        messages: [{ role: 'user', content: prompt.user }],
      }),
    });
    if (!response.ok) throw await providerError(response);
    const data = (await response.json()) as { content?: { type: string; text?: string }[] };
    return (data.content ?? [])
      .filter((block) => block.type === 'text')
      .map((block) => block.text ?? '')
      .join('');
  }

  const response = await fetchFn(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${config.apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: prompt.maxTokens,
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user },
      ],
    }),
  });
  if (!response.ok) throw await providerError(response);
  const data = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new ProviderError(0);
  return content;
}
