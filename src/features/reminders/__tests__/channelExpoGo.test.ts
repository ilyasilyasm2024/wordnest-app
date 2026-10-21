import * as Notifications from '../expoNotifications';
import { configureNotifications, resetNotificationChannel } from '../notifications';

jest.mock('expo-constants', () => ({
  __esModule: true,
  ExecutionEnvironment: { StoreClient: 'storeClient', Bare: 'bare', Standalone: 'standalone' },
  default: { executionEnvironment: 'storeClient' },
}));

describe('notification channel in Expo Go', () => {
  it("doesn't try to create the channel (it can't), so no warning is logged", async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    resetNotificationChannel();
    await configureNotifications('Study reminders');
    expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
