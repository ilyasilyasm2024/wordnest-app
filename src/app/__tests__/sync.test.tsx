import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { getSupabase } from '@/features/account/client';
import { listDecks } from '@/features/decks/repository';
import { createTestDb } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';
import { fakeRemote } from '@/test-utils/fakeRemote';
import { fakeSession, fakeSupabase } from '@/test-utils/fakeSupabase';
import { openSection } from '@/test-utils/settings';

let mockDb: AppDatabase;
jest.mock('@/db/DatabaseGate', () => {
  const { createElement } = jest.requireActual('react');
  const { DbProvider } = jest.requireActual('@/db/DbProvider');
  return {
    DatabaseGate: ({ children }: { children: unknown }) =>
      createElement(DbProvider, { db: mockDb }, children),
  };
});

let mockServer = fakeRemote();
jest.mock('@/features/sync/remote', () => ({
  ...jest.requireActual('@/features/sync/remote'),
  supabaseRemote: () => mockServer,
}));

const mockedGetSupabase = jest.mocked(getSupabase);

/** Puts a deck on the server, as if another phone had uploaded it. */
async function deckFromOtherPhone(name: string) {
  const other = createTestDb();
  const { createDeck } = jest.requireActual('@/features/decks/repository');
  createDeck(other, { name, sourceLang: 'en', targetLang: 'fr' }, new Date());
  const { syncOnce } = jest.requireActual('@/features/sync/engine');
  await syncOnce(other, mockServer, 'user-1');
}

beforeEach(() => {
  mockDb = createTestDb();
  mockServer = fakeRemote();
});

afterEach(() => {
  mockedGetSupabase.mockReturnValue(null);
  jest.useRealTimers();
});

describe('Sync in the app', () => {
  it('signed in: words from another phone appear, and Settings shows the sync time', async () => {
    await deckFromOtherPhone('From my other phone');
    mockedGetSupabase.mockReturnValue(fakeSupabase(fakeSession('me@example.com', 'user-1')).client);
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByText('From my other phone')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('tab-settings'));
    await openSection('account');
    expect(await screen.findByTestId('sync-status')).toHaveTextContent(/^Synced at \d\d:\d\d$/);
  });

  it('"Sync now" uploads local words', async () => {
    mockedGetSupabase.mockReturnValue(fakeSupabase(fakeSession('me@example.com', 'user-1')).client);
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('account');
    await waitFor(() => expect(screen.getByTestId('sync-status')).toHaveTextContent(/Synced at/));
    const { createDeck } = jest.requireActual('@/features/decks/repository');
    createDeck(mockDb, { name: 'New here', sourceLang: 'en', targetLang: 'fr' }, new Date());
    await fireEvent.press(screen.getByTestId('sync-now'));
    await waitFor(() =>
      expect(mockServer.rows('decks').map((row) => row.name)).toEqual(['New here']),
    );
  });

  it('works fully with no network: the failure is shown, nothing blocks, and it retries', async () => {
    jest.useFakeTimers();
    mockServer.setOnline(false);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockedGetSupabase.mockReturnValue(fakeSupabase(fakeSession('me@example.com', 'user-1')).client);
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('account');
    await waitFor(() => expect(screen.getByTestId('sync-status')).toHaveTextContent(/Sync failed/));
    expect(screen.getByTestId('sync-error')).toHaveTextContent('Network request failed');
    warn.mockRestore();

    // The app keeps working offline.
    await fireEvent.press(screen.getByTestId('tab-decks'));
    await fireEvent.press(await screen.findByTestId('decks-empty-action'));
    await fireEvent.changeText(await screen.findByTestId('deck-name-input'), 'Offline deck');
    await fireEvent.press(screen.getByTestId('deck-save'));
    await waitFor(() => expect(listDecks(mockDb).map((d) => d.name)).toEqual(['Offline deck']));

    // Back online: the automatic retry uploads it.
    mockServer.setOnline(true);
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    await waitFor(() =>
      expect(mockServer.rows('decks').map((row) => row.name)).toEqual(['Offline deck']),
    );
  });

  it('signed out: nothing is sent anywhere', async () => {
    mockedGetSupabase.mockReturnValue(fakeSupabase(null).client);
    const { createDeck } = jest.requireActual('@/features/decks/repository');
    createDeck(mockDb, { name: 'Private', sourceLang: 'en', targetLang: 'fr' }, new Date());
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByText('Private')).toBeOnTheScreen();
    expect(mockServer.pushes).toBe(0);
  });
});
