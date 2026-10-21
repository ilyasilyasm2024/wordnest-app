import { reviewLogs } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { getSetting } from '@/features/settings/repository';

import { computeDailyProgress, countByLocalDay, type DailyProgress } from './streak';

/** Today's answers vs the daily goal, and the streaks, from every review ever logged. */
export function getDailyProgress(db: AppDatabase, now: Date): DailyProgress {
  const times = db
    .select({ at: reviewLogs.reviewedAt })
    .from(reviewLogs)
    .all()
    .map((row) => row.at);
  return computeDailyProgress(countByLocalDay(times), getSetting(db, 'dailyGoal'), now);
}
