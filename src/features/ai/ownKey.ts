/**
 * "Use my own API key": the user picks an AI provider and pastes their key in Settings. The key is
 * kept in the phone's secure storage and sent only to that provider (no account needed).
 */
import type { ProviderConfig } from '../../../supabase/functions/ai-assist/providers';

export const RECOMMENDED_GEMINI_MODEL = 'gemini-3.1-flash-lite';

/** Only Google Gemini: its free tier (Flash / Flash-Lite, daily limits, no card) is enough. */
export const OWN_KEY_PROVIDERS = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: RECOMMENDED_GEMINI_MODEL,
    keyUrl: 'https://aistudio.google.com/apikey',
  },
] as const;

const NOT_TEXT = /image|tts|live|audio|embed|computer|robotics|veo|imagen/i;

/**
 * Gemini models usable on the free tier: Flash and Flash-Lite text models (Pro is paid-only),
 * recommended one first. Google can change its free tier; the live limits are in AI Studio.
 */
export function freeGeminiModels(ids: readonly string[]): string[] {
  const free = ids.filter(
    (id) => /^gemini-/.test(id) && /flash/.test(id) && !/pro/.test(id) && !NOT_TEXT.test(id),
  );
  const rank = (id: string) => (id === RECOMMENDED_GEMINI_MODEL ? 0 : /lite/.test(id) ? 1 : 2);
  return [...new Set(free)].sort((a, b) => rank(a) - rank(b) || b.localeCompare(a));
}

export type OwnKeyProviderId = (typeof OWN_KEY_PROVIDERS)[number]['id'];

export function ownKeyProvider(id: string) {
  return OWN_KEY_PROVIDERS.find((provider) => provider.id === id);
}

/** What Settings stores (the key itself lives in secure storage, not here). */
export type OwnKeySettings = {
  provider: OwnKeyProviderId;
  model: string;
  /** Off keeps the key saved; missing means on (older saved settings). */
  enabled?: boolean;
} | null;

export function isValidOwnKeySettings(value: unknown): value is Exclude<OwnKeySettings, null> {
  const v = value as { provider?: unknown; model?: unknown; enabled?: unknown } | null;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.provider === 'string' &&
    ownKeyProvider(v.provider) !== undefined &&
    typeof v.model === 'string' &&
    v.model.trim().length > 0 &&
    v.model.length <= 100 &&
    (v.enabled === undefined || typeof v.enabled === 'boolean')
  );
}

/** The model call configuration for a provider, key and model. */
export function ownKeyConfig(id: OwnKeyProviderId, apiKey: string, model: string): ProviderConfig {
  const provider = ownKeyProvider(id)!;
  const key = apiKey.trim();
  const name = model.trim() || provider.model;
  return { kind: 'openai-compatible', apiKey: key, baseUrl: provider.baseUrl, model: name };
}

/** "AIza••••1234": enough to recognise a saved key without showing it. */
export function maskKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 8) return '••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}
