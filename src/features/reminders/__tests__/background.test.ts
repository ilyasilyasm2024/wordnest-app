import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { setSetting } from '@/features/settings/repository';
import { createTestDb } from '@/test-utils';

import { refillInBackground } from '../background';
import * as Notifications from '../expoNotifications';
import { keepRefillRegistered, REMINDER_TASK } from '../refillTask';

let mockDb: ReturnType<typeof createTestDb>;
jest.mock('@/db/client', () => ({ getDatabase: () => mockDb }));
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({
  migrate: jest.fn(() => Promise.resolve()),
}));

const defineTaskCalls = jest.mocked(TaskManager.defineTask).mock.calls.slice();
beforeEach(() => {
  jest.clearAllMocks();
  mockDb = createTestDb();
});

describe('background refill of notifications', () => {
  it('is defined when the bundle loads, and plans notifications when the phone runs it', async () => {
    expect(defineTaskCalls).toContainEqual([REMINDER_TASK, refillInBackground]);

    setSetting(mockDb, 'reminderEnabled', true, new Date());
    jest
      .mocked(Notifications.getPermissionsAsync)
      .mockResolvedValue({ granted: true, canAskAgain: true } as never);
    await expect(refillInBackground()).resolves.toBe(BackgroundTask.BackgroundTaskResult.Success);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled();
  });

  it('is registered while notifications are on, and removed when they are off', async () => {
    await keepRefillRegistered(true);
    expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledWith(REMINDER_TASK, {
      minimumInterval: 60,
    });

    jest.mocked(TaskManager.isTaskRegisteredAsync).mockResolvedValue(true);
    await keepRefillRegistered(true);
    expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledTimes(1);
    await keepRefillRegistered(false);
    expect(BackgroundTask.unregisterTaskAsync).toHaveBeenCalledWith(REMINDER_TASK);
  });

  it('is not registered when the phone does not allow background work', async () => {
    jest.mocked(TaskManager.isTaskRegisteredAsync).mockResolvedValue(false);
    jest
      .mocked(BackgroundTask.getStatusAsync)
      .mockResolvedValueOnce(BackgroundTask.BackgroundTaskStatus.Restricted);
    await keepRefillRegistered(true);
    expect(BackgroundTask.registerTaskAsync).not.toHaveBeenCalled();
  });
});
