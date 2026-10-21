import * as Notifications from '@/features/reminders/expoNotifications';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { createCard, getCard } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { getSetting } from '@/features/settings/repository';
import { resetNotificationChannel } from '@/features/reminders/notifications';
import { createTestDb } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';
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

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
  resetNotificationChannel();
});

describe('Favorites and word notifications', () => {
  it('stars a word from the deck list', async () => {
    const deck = createDeck(
      mockDb,
      { name: 'House', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    const card = createCard(mockDb, deck.id, { term: 'door', translation: 'porte' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId(`card-row-${card.id}-fav`));
    expect(getCard(mockDb, card.id)?.isFavorite).toBe(true);
    await fireEvent.press(screen.getByTestId(`card-row-${card.id}-fav`));
    expect(getCard(mockDb, card.id)?.isFavorite).toBe(false);
  });

  it('turning on asks for permission, then the user picks decks, frequency and hours', async () => {
    const deck = createDeck(
      mockDb,
      { name: 'House', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    createCard(mockDb, deck.id, { term: 'door', translation: 'porte' }, new Date());
    createCard(mockDb, deck.id, { term: 'roof', translation: 'toit' }, new Date());
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('word-notifications');
    await fireEvent.press(await screen.findByTestId('word-notif-on'));
    await waitFor(() => expect(getSetting(mockDb, 'wordNotifications').enabled).toBe(true));
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();

    // Favorites is on by default but there are none yet.
    expect(await screen.findByTestId('word-notif-empty')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`word-notif-deck-${deck.id}`));
    await fireEvent.press(screen.getByTestId('word-notif-every-120'));
    await fireEvent.press(screen.getByTestId('word-notif-start-plus'));
    expect(getSetting(mockDb, 'wordNotifications')).toMatchObject({
      enabled: true,
      deckIds: [deck.id],
      everyMinutes: 120,
      startHour: 10,
      endHour: 21,
    });
    expect(screen.getByTestId('word-notif-summary')).toHaveTextContent(
      '6 notifications a day between 10:00 and 21:00, from 2 words.',
    );
    expect(screen.queryByTestId('word-notif-refill')).toBeNull();

    // Every 2 minutes: more than the phone keeps, so the user is told to open the app now and then.
    await fireEvent.press(screen.getByTestId('word-notif-every-2'));
    expect(screen.getByTestId('word-notif-every-2')).toHaveTextContent('2 min');
    expect(screen.getByTestId('word-notif-refill')).toHaveTextContent(/next 1 hour is planned/);
  });

  it('"Send a test now" shows a word notification in a few seconds', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const deck = createDeck(
      mockDb,
      { name: 'House', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    createCard(mockDb, deck.id, { term: 'door', translation: 'porte' }, new Date());
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('word-notifications');
    await fireEvent.press(await screen.findByTestId('word-notif-on'));
    await fireEvent.press(await screen.findByTestId(`word-notif-deck-${deck.id}`));
    await fireEvent.press(await screen.findByTestId('word-notif-test'));
    await waitFor(() =>
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
        expect.objectContaining({ content: { title: '💡 door', body: 'porte' } }),
      ),
    );
    expect(alert).toHaveBeenCalledWith('Test sent', expect.any(String));
    alert.mockRestore();
  });

  it('works in Expo Go where Android channels cannot be created (default channel)', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest
      .mocked(Notifications.setNotificationChannelAsync)
      .mockRejectedValue(new Error('NotificationsChannelsProvider is null'));
    const deck = createDeck(
      mockDb,
      { name: 'House', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    createCard(mockDb, deck.id, { term: 'door', translation: 'porte' }, new Date());
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('word-notifications');
    await fireEvent.press(await screen.findByTestId('word-notif-on'));
    await waitFor(() => expect(getSetting(mockDb, 'wordNotifications').enabled).toBe(true));
    await fireEvent.press(await screen.findByTestId(`word-notif-deck-${deck.id}`));
    await fireEvent.press(await screen.findByTestId('word-notif-test'));
    await waitFor(() => expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled());
    const [request] = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls[0];
    expect(request.trigger).not.toHaveProperty('channelId');
    // Tried only once per app run (no repeated warnings).
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledTimes(1);
    jest.mocked(Notifications.setNotificationChannelAsync).mockResolvedValue(null);
    jest.restoreAllMocks();
  });

  it('a failure when turning on is shown instead of doing nothing', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest
      .mocked(Notifications.getPermissionsAsync)
      .mockRejectedValueOnce(new Error('Permissions broken'));
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('word-notifications');
    await fireEvent.press(await screen.findByTestId('word-notif-on'));
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        "Notifications couldn't be turned on",
        expect.stringContaining('Permissions broken'),
      ),
    );
    expect(getSetting(mockDb, 'wordNotifications').enabled).toBe(false);
    jest.restoreAllMocks();
  });
});
