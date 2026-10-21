/**
 * Daily reminder planning (pure). Reminders are one-off notifications for the next few days,
 * rebuilt whenever the app is used, so each one can say how many words wait that day and the
 * one for today is skipped once the daily goal is met.
 */

export type ReminderTime = { hour: number; minute: number };

export type PlannedReminder = {
  at: Date;
  /** Reviews waiting at that time if the user doesn't study before (they pile up). */
  waiting: number;
  /** Streak to protect (only today: a missed day ends it). */
  streak: number;
};

/** How many days ahead are scheduled (the plan is renewed every time the app is used). */
export const PLAN_DAYS = 7;

export type PlanInput = {
  now: Date;
  time: ReminderTime;
  goalMetToday: boolean;
  /** Current streak (counting today or yesterday). */
  streak: number;
  /** Reviews due per day from today (index 0 includes overdue ones), like `forecast`. */
  duePerDay: readonly number[];
  days?: number;
};

/** The local time `time` on the day `offset` days after `now` (DST-safe: local date parts). */
export function reminderDate(now: Date, time: ReminderTime, offset: number): Date {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offset,
    time.hour,
    time.minute,
  );
}

/** The next time a reminder will fire, or null if none is planned. */
export function nextReminder(plan: readonly PlannedReminder[]): Date | null {
  return plan[0]?.at ?? null;
}

export function planReminders({
  now,
  time,
  goalMetToday,
  streak,
  duePerDay,
  days = PLAN_DAYS,
}: PlanInput): PlannedReminder[] {
  const plan: PlannedReminder[] = [];
  let waiting = 0;
  for (let offset = 0; offset < days; offset += 1) {
    waiting += duePerDay[offset] ?? 0;
    const at = reminderDate(now, time, offset);
    if (at <= now) continue;
    if (offset === 0 && goalMetToday) continue;
    plan.push({ at, waiting, streak: offset === 0 ? streak : 0 });
  }
  return plan;
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** Notification text for a planned reminder. */
export function reminderContent(reminder: PlannedReminder, t: Translate) {
  const body =
    reminder.waiting > 0
      ? t('reminders.waiting', { count: reminder.waiting })
      : t('reminders.learnNew');
  return {
    title:
      reminder.streak > 0
        ? t('reminders.keepStreak', { count: reminder.streak })
        : t('reminders.title'),
    body,
  };
}
