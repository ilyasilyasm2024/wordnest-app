import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { getSupabase } from '@/features/account/client';
import { useAuth, useSession } from '@/features/account/hooks';
import { useSetting } from '@/features/settings/hooks';

import { createAi, createDirectAi, type Ai } from './client';
import { getApiKeyVersion, loadApiKey, subscribeApiKey } from './keyStore';
import { ownKeyConfig } from './ownKey';

/**
 * WordNest AI through the account (Supabase Edge Function `ai-assist`) is off unless this build
 * sets EXPO_PUBLIC_AI_SERVER=true (after deploying the function, docs/CLOUD.md). By default AI
 * uses the user's own Google Gemini key.
 */
export function serverAiEnabled(): boolean {
  return process.env.EXPO_PUBLIC_AI_SERVER === 'true';
}

/** The user's own API key from secure storage (undefined while loading). */
export function useOwnApiKey(enabled: boolean): string | null | undefined {
  const version = useSyncExternalStore(subscribeApiKey, getApiKeyVersion, getApiKeyVersion);
  const [loaded, setLoaded] = useState<{ version: number; key: string | null } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    loadApiKey().then((key) => active && setLoaded({ version, key }));
    return () => {
      active = false;
    };
  }, [enabled, version]);
  if (!enabled) return null;
  return loaded && loaded.version === version ? loaded.key : undefined;
}

/**
 * The AI helper: the user's own API key if set (works without an account), otherwise WordNest AI
 * through the account when the server AI is enabled (see serverAiEnabled), otherwise null.
 */
export function useAi(): {
  ai: Ai | null;
  source: 'ownKey' | 'account' | null;
  signedIn: boolean;
  available: boolean;
} {
  const session = useSession(useAuth());
  const signedIn = Boolean(session);
  const ownKey = useSetting('aiOwnKey').value;
  const apiKey = useOwnApiKey(ownKey !== null);
  const enabled = ownKey !== null && ownKey.enabled !== false;
  const provider = enabled ? ownKey?.provider : undefined;
  const model = enabled ? ownKey?.model : undefined;

  return useMemo(() => {
    if (provider && model && apiKey) {
      return {
        ai: createDirectAi(ownKeyConfig(provider, apiKey, model)),
        source: 'ownKey' as const,
        signedIn,
        available: true,
      };
    }
    const client = getSupabase();
    const ai = client && signedIn && serverAiEnabled() ? createAi(client) : null;
    return { ai, source: ai ? ('account' as const) : null, signedIn, available: client !== null };
  }, [provider, model, apiKey, signedIn]);
}

/**
 * The AI helper plus `ensureAi()`: true when AI can be used; otherwise explains that AI is off and
 * offers to open Settings → AI assistant.
 */
export function useAiGate() {
  const result = useAi();
  const { t } = useTranslation();
  const router = useRouter();
  const ensureAi = () => {
    if (result.ai) return true;
    Alert.alert(t('ai.offTitle'), t('ai.offMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('ai.openSettings'),
        onPress: () => router.navigate({ pathname: '/settings', params: { open: 'ai' } }),
      },
    ]);
    return false;
  };
  return { ...result, ensureAi };
}
