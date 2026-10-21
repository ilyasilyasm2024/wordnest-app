/**
 * The ai-assist request handler with its outside world injected (auth, quota, model), so it is
 * unit-tested in Jest; `index.ts` wires the real Supabase / Anthropic calls for Deno.
 */
import {
  buildPrompt,
  DAILY_LIMIT,
  parseModelOutput,
  validateRequest,
  type AiError,
  type AiResult,
  type Prompt,
} from './logic.ts';

export type Deps = {
  /** The signed-in user's id from the request's JWT, or null. */
  getUserId: (authorization: string) => Promise<string | null>;
  /** Counts one use for today; false once the daily limit is reached. */
  takeQuota: (authorization: string, limit: number) => Promise<boolean>;
  /** Calls the model and returns its text. Throws on failure. */
  callModel: (prompt: Prompt) => Promise<string>;
};

export type Reply = { status: number; body: { result: AiResult } | { error: AiError } };

const fail = (status: number, error: AiError): Reply => ({ status, body: { error } });

export async function handle(
  authorization: string | null,
  body: unknown,
  deps: Deps,
): Promise<Reply> {
  if (!authorization) return fail(401, 'signedOut');
  const userId = await deps.getUserId(authorization).catch(() => null);
  if (!userId) return fail(401, 'signedOut');

  const request = validateRequest(body);
  if (!request.ok) return fail(400, request.error);

  let allowed: boolean;
  try {
    allowed = await deps.takeQuota(authorization, DAILY_LIMIT);
  } catch {
    return fail(503, 'unavailable');
  }
  if (!allowed) return fail(429, 'rateLimited');

  let text: string;
  try {
    text = await deps.callModel(buildPrompt(request.value));
  } catch {
    return fail(503, 'unavailable');
  }
  const result = parseModelOutput(request.value, text);
  return result.ok ? { status: 200, body: { result: result.value } } : fail(502, 'badOutput');
}
