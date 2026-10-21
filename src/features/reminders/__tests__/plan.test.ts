import {
  nextReminder,
  planReminders,
  reminderContent,
  reminderDate,
  type PlanInput,
} from '../plan';

/** Local-time date (tests run in the machine's time zone, like the app). */
const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);
const base: PlanInput = {
  now: local(2026, 5, 10, 9, 0),
  time: { hour: 19, minute: 30 },
  goalMetToday: false,
  streak: 0,
  duePerDay: [],
};
const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key;

describe('planReminders', () => {
  it('fires today when the time is still ahead, then every day', () => {
    const plan = planReminders(base);
    expect(plan).toHaveLength(7);
    expect(nextReminder(plan)).toEqual(local(2026, 5, 10, 19, 30));
    expect(plan[6].at).toEqual(local(2026, 5, 16, 19, 30));
  });

  it('starts tomorrow when today’s time has passed', () => {
    const plan = planReminders({ ...base, now: local(2026, 5, 10, 19, 30) });
    expect(nextReminder(plan)).toEqual(local(2026, 5, 11, 19, 30));
    expect(plan).toHaveLength(6);
  });

  it('skips today when the daily goal is already met', () => {
    const plan = planReminders({ ...base, goalMetToday: true });
    expect(nextReminder(plan)).toEqual(local(2026, 5, 11, 19, 30));
  });

  it('says how many words wait, piling up while the user does not study', () => {
    const plan = planReminders({ ...base, duePerDay: [4, 0, 3, 1], days: 4 });
    expect(plan.map((r) => r.waiting)).toEqual([4, 4, 7, 8]);
  });

  it('mentions the streak only today (a missed day ends it)', () => {
    const plan = planReminders({ ...base, streak: 5, days: 3 });
    expect(plan.map((r) => r.streak)).toEqual([5, 0, 0]);
  });

  it('keeps the same local time every day, across month ends and clock changes', () => {
    const plan = planReminders({ ...base, now: local(2026, 3, 27, 8), days: 7 });
    for (const [i, reminder] of plan.entries()) {
      expect([reminder.at.getHours(), reminder.at.getMinutes()]).toEqual([19, 30]);
      expect(reminder.at.getDate()).toBe(local(2026, 3, 27 + i).getDate());
    }
    expect(reminderDate(local(2026, 1, 31, 8), { hour: 7, minute: 0 }, 1)).toEqual(
      local(2026, 2, 1, 7, 0),
    );
  });
});

describe('reminderContent', () => {
  it('counts waiting words, or invites to learn new ones', () => {
    expect(reminderContent({ at: base.now, waiting: 15, streak: 0 }, t)).toEqual({
      title: 'reminders.title',
      body: 'reminders.waiting {"count":15}',
    });
    expect(reminderContent({ at: base.now, waiting: 0, streak: 0 }, t).body).toBe(
      'reminders.learnNew',
    );
  });

  it('puts the streak in the title when there is one to keep', () => {
    expect(reminderContent({ at: base.now, waiting: 2, streak: 3 }, t).title).toBe(
      'reminders.keepStreak {"count":3}',
    );
  });
});
