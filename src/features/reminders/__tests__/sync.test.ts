import * as Notifications from '../expoNotifications';

import { getSetting, setSetting } from '@/features/settings/repository';
import { i18n, initI18n } from '@/i18n';
import { createTestDb, makeCard, makeDeck, makeReviewLog } from '@/test-utils';

import { resetReminderSync, syncReminders } from '../hooks';

const mocked = jest.mocked(Notifications);
const t = (key: string, options?: Record<string, unknown>) => i18n.t(key, options);

beforeAll(() => initI18n('en'));
beforeEach(() => {
  jest.clearAllMocks();
  resetReminderSync();
  mocked.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as never);
});

function enabledDb() {
  const db = createTestDb();
  setSetting(db, 'reminderEnabled', true, new Date());
  setSetting(db, 'reminderTime', { hour: 23, minute: 59 }, new Date());
  return db;
}

describe('syncReminders', () => {
  it('cancels reminders when they are off', async () => {
    await syncReminders(createTestDb(), t);
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('schedules the next days with their text', async () => {
    await syncReminders(enabledDb(), t);
    const calls = mocked.scheduleNotificationAsync.mock.calls.map(([request]) => request);
    expect(calls.length).toBeGreaterThanOrEqual(6);
    expect(calls[0]).toMatchObject({
      content: {
        title: 'Time for your words',
        body: 'A few minutes today keeps your words fresh.',
      },
      trigger: { type: 'date', channelId: 'reminders-popup' },
    });
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalledWith(
      'reminders-popup',
      expect.objectContaining({ name: 'Study reminders' }),
    );
  });

  it('pops up on top of the screen (HIGH channel) and drops the old silent channel', async () => {
    await syncReminders(enabledDb(), t);
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalledWith(
      'reminders-popup',
      expect.objectContaining({ importance: Notifications.AndroidImportance.HIGH }),
    );
    expect(mocked.deleteNotificationChannelAsync).toHaveBeenCalledWith('reminders');
  });

  it('skips today once the goal is met', async () => {
    const db = enabledDb();
    setSetting(db, 'dailyGoal', 5, new Date());
    const card = makeCard(db, { deckId: makeDeck(db).id });
    for (let i = 0; i < 5; i += 1) makeReviewLog(db, { cardId: card.id, reviewedAt: new Date() });
    await syncReminders(db, t);
    const first = mocked.scheduleNotificationAsync.mock.calls[0][0].trigger as { date: Date };
    expect(first.date.getDate()).not.toBe(new Date().getDate());
  });

  it('does nothing without permission', async () => {
    mocked.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true } as never);
    await syncReminders(enabledDb(), t);
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('does not reschedule an identical plan', async () => {
    const db = enabledDb();
    await syncReminders(db, t);
    const count = mocked.scheduleNotificationAsync.mock.calls.length;
    await syncReminders(db, t);
    expect(mocked.scheduleNotificationAsync.mock.calls).toHaveLength(count);
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
  });

  it('never runs two syncs at once, so the alarms never add up past the plan (Android: 500 max)', async () => {
    const db = enabledDb();
    let pending = 0;
    let most = 0;
    let changed = false;
    const plans: number[] = [];
    mocked.cancelAllScheduledNotificationsAsync.mockImplementation(async () => {
      pending = 0;
      plans.push(0);
    });
    mocked.scheduleNotificationAsync.mockImplementation(async () => {
      plans[plans.length - 1] += 1;
      if (!changed) {
        changed = true; // the user changes a setting while the first plan is being scheduled
        setSetting(db, 'reminderTime', { hour: 8, minute: 0 }, new Date());
        second = syncReminders(db, t);
        third = syncReminders(db, t);
      }
      pending += 1;
      most = Math.max(most, pending);
      await new Promise((resolve) => setTimeout(resolve, 1));
      return 'id';
    });
    let second: Promise<void> | undefined;
    let third: Promise<void> | undefined;
    try {
      await syncReminders(db, t);
      expect(third).toBe(second); // calls made while one runs share one follow-up
      await second;
      expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
      // Never more alarms at once than the biggest single plan.
      expect(most).toBe(Math.max(...plans));
    } finally {
      mocked.scheduleNotificationAsync.mockImplementation(() => Promise.resolve('id'));
      mocked.cancelAllScheduledNotificationsAsync.mockImplementation(() => Promise.resolve());
    }
  });

  it('tries again after scheduling failed, even when the plan did not change', async () => {
    const db = enabledDb();
    mocked.scheduleNotificationAsync.mockRejectedValueOnce(new Error('Maximum limit of alarms'));
    await expect(syncReminders(db, t)).rejects.toThrow('Maximum limit');
    await syncReminders(db, t);
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
  });

  it('schedules word notifications from the chosen deck, together with the daily reminder', async () => {
    const db = enabledDb();
    const deck = makeDeck(db);
    makeCard(db, { deckId: deck.id, term: 'apple', translation: 'pomme' });
    setSetting(
      db,
      'wordNotifications',
      {
        enabled: true,
        deckIds: [deck.id],
        favorites: false,
        everyMinutes: 360,
        startHour: 0,
        endHour: 23,
      },
      new Date(),
    );
    await syncReminders(db, t);
    const contents = mocked.scheduleNotificationAsync.mock.calls.map(
      ([request]) => request.content,
    );
    expect(contents).toEqual(expect.arrayContaining([{ title: '💡 apple', body: 'pomme' }]));
    expect(contents).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: 'Time for your words' })]),
    );
    const times = mocked.scheduleNotificationAsync.mock.calls.map(([request]) =>
      (request.trigger as { date: Date }).date.getTime(),
    );
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('word notifications work without the daily reminder', async () => {
    const db = createTestDb();
    const deck = makeDeck(db);
    makeCard(db, { deckId: deck.id, term: 'apple', translation: 'pomme' });
    setSetting(
      db,
      'wordNotifications',
      {
        enabled: true,
        deckIds: [deck.id],
        favorites: false,
        everyMinutes: 360,
        startHour: 0,
        endHour: 23,
      },
      new Date(),
    );
    await syncReminders(db, t);
    const contents = mocked.scheduleNotificationAsync.mock.calls.map(
      ([request]) => request.content,
    );
    expect(contents.length).toBeGreaterThan(0);
    expect(contents.every((content) => content.title === '💡 apple')).toBe(true);
  });

  it('remembers how far the round of words got, and goes on from there', async () => {
    jest.useFakeTimers({ now: new Date(2026, 9, 16, 8, 0) });
    try {
      const db = createTestDb();
      const deck = makeDeck(db);
      for (const term of ['a', 'b', 'c', 'd', 'e']) makeCard(db, { deckId: deck.id, term });
      setSetting(
        db,
        'wordNotifications',
        {
          enabled: true,
          deckIds: [deck.id],
          favorites: false,
          everyMinutes: 60,
          startHour: 9,
          endHour: 21,
        },
        new Date(),
      );
      await syncReminders(db, t);
      const first = mocked.scheduleNotificationAsync.mock.calls.map(([r]) => r.content.title);
      expect(getSetting(db, 'wordCursor')).toEqual({ index: 0, after: Date.now() });

      // Three notifications later (9:00, 10:00, 11:00), the app is opened again.
      jest.setSystemTime(new Date(2026, 9, 16, 11, 30));
      mocked.scheduleNotificationAsync.mockClear();
      await syncReminders(db, t);
      expect(getSetting(db, 'wordCursor')).toEqual({
        index: 3,
        after: new Date(2026, 9, 16, 11, 0).getTime(),
      });
      const later = mocked.scheduleNotificationAsync.mock.calls.map(([r]) => r.content.title);
      expect(later.slice(0, first.length - 3)).toEqual(first.slice(3));
    } finally {
      jest.useRealTimers();
    }
  });

  it('turning word notifications off pauses the round where it is', async () => {
    const db = createTestDb();
    setSetting(db, 'wordCursor', { index: 12, after: Date.now() - 60_000 }, new Date());
    await syncReminders(db, t);
    expect(getSetting(db, 'wordCursor')).toEqual({ index: 12, after: null });
  });
});
