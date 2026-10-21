// Fixed timezone so "today" / local-midnight logic is deterministic in every environment.
process.env.TZ = 'UTC';

// Native modules without a Jest implementation are replaced by Node equivalents here.

jest.mock('expo-crypto', () => ({
  ...jest.requireActual('expo-crypto'),
  randomUUID: () => jest.requireActual<typeof import('crypto')>('crypto').randomUUID(),
}));

// expo-speech: no audio in tests; calls are recorded for assertions.
jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(() => Promise.resolve()),
  isSpeakingAsync: jest.fn(() => Promise.resolve(false)),
  getAvailableVoicesAsync: jest.fn(() =>
    Promise.resolve([
      { identifier: 'en', name: 'English', language: 'en-US', quality: 'Default' },
      { identifier: 'fr', name: 'French', language: 'fr-FR', quality: 'Default' },
    ]),
  ),
}));
