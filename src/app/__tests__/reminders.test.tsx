import * as Notifications from '@/features/reminders/expoNotifications';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { getSetting, setSetting } from '@/features/settings/repository';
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

const mocked = jest.mocked(Notifications);

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
});

describe('Settings — daily reminder', () => {
  it('asks for permission only when the reminder is turned on', async () => {
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('reminder');
    expect(await screen.findByTestId('reminder-off')).toBeSelected();
    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(screen.queryByTestId('reminder-hour')).toBeNull();

    await fireEvent.press(screen.getByTestId('reminder-on'));
    await waitFor(() => expect(getSetting(mockDb, 'reminderEnabled')).toBe(true));
    expect(mocked.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('reminder-summary')).toHaveTextContent(
      'Every day at 19:00, unless you already reached your daily goal.',
    );
  });

  it('stays off and explains when permission is refused', async () => {
    mocked.requestPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('reminder');
    await fireEvent.press(await screen.findByTestId('reminder-on'));
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith('Notifications are off', expect.any(String)),
    );
    expect(getSetting(mockDb, 'reminderEnabled')).toBe(false);
    alert.mockRestore();
  });

  it('changes the reminder time', async () => {
    setSetting(mockDb, 'reminderEnabled', true, new Date());
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('reminder');
    await fireEvent.press(await screen.findByTestId('reminder-hour-plus'));
    await fireEvent.press(screen.getByTestId('reminder-minute-plus'));
    expect(screen.getByTestId('reminder-summary')).toHaveTextContent(/at 20:15/);
    expect(getSetting(mockDb, 'reminderTime')).toEqual({ hour: 20, minute: 15 });
  });
});
