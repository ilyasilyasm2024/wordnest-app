import * as Notifications from '../expoNotifications';

import { setSetting } from '@/features/settings/repository';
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
      trigger: { type: 'date', channelId: 'reminders' },
    });
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalledWith(
      'reminders',
      expect.objectContaining({ name: 'Study reminders' }),
    );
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
    // Study reminders are dated; words repeat every day on their own (no need to open the app).
    const triggers = mocked.scheduleNotificationAsync.mock.calls.map(
      ([request]) => request.trigger as { type: string; hour?: number; minute?: number },
    );
    const daily = triggers.filter((trigger) => trigger.type === 'daily');
    expect(daily.map(({ hour, minute }) => [hour, minute])).toEqual([
      [0, 0],
      [6, 0],
      [12, 0],
      [18, 0],
    ]);
    expect(triggers.filter((trigger) => trigger.type === 'date').length).toBeGreaterThan(0);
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
});
