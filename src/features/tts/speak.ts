import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import { speechLanguageFor, voiceMatches } from '@/lib/speechLanguage';

type SpeakOptions = { rate?: number; onError?: () => void };

/** Reads `text` aloud in the deck language `languageCode`, interrupting anything playing. */
export function speak(
  text: string,
  languageCode: string,
  { rate = 1, onError }: SpeakOptions = {},
) {
  if (!text.trim()) return;
  Speech.stop().catch(() => {});
  Speech.speak(text, {
    language: speechLanguageFor(languageCode, Platform.OS),
    rate,
    onError: () => onError?.(),
  });
}

export function stopSpeaking() {
  Speech.stop().catch(() => {});
}

/**
 * Whether the device has a voice for the language. Unknown (true) when the device reports no voices
 * at all — some Android devices only list voices lazily.
 */
export async function hasVoiceFor(languageCode: string): Promise<boolean> {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    if (voices.length === 0) return true;
    return voices.some((voice) => voiceMatches(voice.language, languageCode));
  } catch {
    return true;
  }
}
