import * as SecureStore from 'expo-secure-store';

const KEY = 'ai.ownApiKey';

let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

/** Bumps whenever the key is saved or removed (for useSyncExternalStore). */
export function getApiKeyVersion(): number {
  return version;
}

export function subscribeApiKey(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The user's own AI API key, in the phone's secure storage (Keystore / Keychain). */
export async function loadApiKey(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

export async function saveApiKey(value: string): Promise<void> {
  await SecureStore.setItemAsync(KEY, value.trim());
  changed();
}

export async function deleteApiKey(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
  changed();
}
