import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import { hasVoiceFor, speak } from '../speak';

const mocked = jest.mocked(Speech);

beforeEach(() => jest.clearAllMocks());

describe('speak', () => {
  it('stops current speech and speaks with the deck language locale and rate', () => {
    speak('pomme', 'fr', { rate: 0.75 });
    expect(mocked.stop).toHaveBeenCalled();
    expect(mocked.speak).toHaveBeenCalledWith(
      'pomme',
      expect.objectContaining({ language: 'fr-FR', rate: 0.75 }),
    );
  });

  it('Android: the bare language, or the phone reads French with its own (English) voice', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    speak('la pomme', 'fr');
    expect(mocked.speak).toHaveBeenCalledWith(
      'la pomme',
      expect.objectContaining({ language: 'fr' }),
    );
    jest.restoreAllMocks();
  });

  it('ignores blank text', () => {
    speak('   ', 'en');
    expect(mocked.speak).not.toHaveBeenCalled();
  });

  it('reports speech errors to the caller', () => {
    const onError = jest.fn();
    speak('hi', 'en', { onError });
    mocked.speak.mock.calls[0][1]?.onError?.(new Error('no voice'));
    expect(onError).toHaveBeenCalled();
  });
});

describe('hasVoiceFor', () => {
  it('checks the installed voices by base language', async () => {
    expect(await hasVoiceFor('fr')).toBe(true);
    expect(await hasVoiceFor('ja')).toBe(false);
  });

  it('assumes yes when the device lists no voices or the call fails', async () => {
    mocked.getAvailableVoicesAsync.mockResolvedValueOnce([]);
    expect(await hasVoiceFor('ja')).toBe(true);
    mocked.getAvailableVoicesAsync.mockRejectedValueOnce(new Error('x'));
    expect(await hasVoiceFor('ja')).toBe(true);
  });
});
