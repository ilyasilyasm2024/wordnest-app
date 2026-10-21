import { useCallback, useState } from 'react';

import { useDbQuery, type AppDatabase } from '@/db';
import { now } from '@/lib/time';

import { getDailyProgress } from './repository';

/** Live daily goal progress and streak at `at` (pass `useFocusNow()`). */
export function useDailyProgress(at: Date) {
  const query = useCallback((db: AppDatabase) => getDailyProgress(db, at), [at]);
  return useDbQuery(['review_logs', 'settings'], query);
}

/**
 * For the study screen: live daily progress, and the streak to celebrate once the daily goal is reached during this
 * visit (null before that, if it was already met when the screen opened, or after dismiss).
 */
export function useGoalCelebration() {
  const [at] = useState(now);
  const progress = useDailyProgress(at);
  const [metAtStart] = useState(progress.goalMet);
  const [dismissed, setDismissed] = useState(false);
  const show = progress.goalMet && !metAtStart && !dismissed;
  return {
    progress,
    streak: show ? progress.currentStreak : null,
    dismiss: () => setDismissed(true),
  };
}
