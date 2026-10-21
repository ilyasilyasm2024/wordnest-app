import type { SupabaseClient } from '@supabase/supabase-js';

import {
  buildPrompt,
  parseModelOutput,
  validateRequest,
  validateResult,
  type AiError,
  type AiRequest,
  type AiResult,
} from '../../../supabase/functions/ai-assist/logic';
import {
  callProvider,
  ProviderError,
  type ProviderConfig,
} from '../../../supabase/functions/ai-assist/providers';

export type { AiError, AiRequest, AiResult } from '../../../supabase/functions/ai-assist/logic';

export type AiResponse<A extends AiRequest['action']> =
  | { ok: true; value: Extract<AiResult, { action: A }> }
  | { ok: false; error: AiError; detail?: string };

const KNOWN_ERRORS: readonly AiError[] = [
  'signedOut',
  'invalidInput',
  'rateLimited',
  'unavailable',
  'badOutput',
];

/** Maps a failed `functions.invoke` to what we tell the user. */
export async function aiErrorFromInvoke(error: unknown): Promise<AiError> {
  const { name, context } = (error ?? {}) as { name?: string; context?: unknown };
  if (name === 'FunctionsFetchError') return 'network';
  if (
    context instanceof Response ||
    (context && typeof (context as Response).json === 'function')
  ) {
    const response = context as Response;
    const body = await response.json().catch(() => null);
    const code = (body as { error?: unknown } | null)?.error;
    if (KNOWN_ERRORS.includes(code as AiError)) return code as AiError;
    if (response.status === 401) return 'signedOut';
    if (response.status === 429) return 'rateLimited';
  }
  return 'unavailable';
}

/** Calls the ai-assist Edge Function and checks its answer. Nothing is saved here. */
export function createAi(client: SupabaseClient) {
  async function ask<A extends AiRequest['action']>(
    request: Extract<AiRequest, { action: A }>,
  ): Promise<AiResponse<A>> {
    const valid = validateRequest(request);
    if (!valid.ok) return { ok: false, error: 'invalidInput' };
    try {
      const { data, error } = await client.functions.invoke('ai-assist', { body: valid.value });
      if (error) return { ok: false, error: await aiErrorFromInvoke(error) };
      const result = validateResult(valid.value, (data as { result?: unknown } | null)?.result);
      return result.ok
        ? { ok: true, value: result.value as Extract<AiResult, { action: A }> }
        : { ok: false, error: 'badOutput' };
    } catch {
      return { ok: false, error: 'network' };
    }
  }
  return { ask };
}

export type Ai = ReturnType<typeof createAi>;

/** Maps a failed direct call (own API key) to what we tell the user. */
export function aiErrorFromProvider(error: unknown): AiError {
  if (error instanceof ProviderError) {
    const text = `${error.code} ${error.detail}`.toLowerCase();
    if (/insufficient_quota|credit|billing|balance|payment|quota/.test(text)) return 'noCredit';
    if (error.status === 401) return 'invalidKey';
    if (error.status === 403) return text.includes('model') ? 'invalidModel' : 'invalidKey';
    if (error.status === 429) return 'rateLimited';
    if (error.status === 404 || (error.status === 400 && text.includes('model')))
      return 'invalidModel';
    if (error.status === 0) return 'badOutput';
    return 'unavailable';
  }
  return 'network';
}

/** The provider's own explanation of a failure, if it sent one (shown under our message). */
export function providerDetail(error: unknown): string {
  return error instanceof ProviderError ? error.detail : '';
}

/** AI with the user's own API key: the phone calls the provider directly (no account). */
export function createDirectAi(
  config: ProviderConfig,
  fetchFn: (url: string, init: RequestInit) => Promise<Response> = fetch,
) {
  async function ask<A extends AiRequest['action']>(
    request: Extract<AiRequest, { action: A }>,
  ): Promise<AiResponse<A>> {
    const valid = validateRequest(request);
    if (!valid.ok) return { ok: false, error: 'invalidInput' };
    let text: string;
    try {
      text = await callProvider(config, buildPrompt(valid.value), fetchFn);
    } catch (error) {
      const detail = providerDetail(error);
      return { ok: false, error: aiErrorFromProvider(error), ...(detail ? { detail } : {}) };
    }
    const result = parseModelOutput(valid.value, text);
    return result.ok
      ? { ok: true, value: result.value as Extract<AiResult, { action: A }> }
      : { ok: false, error: 'badOutput' };
  }
  return { ask };
}
