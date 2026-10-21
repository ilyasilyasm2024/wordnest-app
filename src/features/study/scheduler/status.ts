import { SCHEDULER_CONFIG } from './config';
import type { SchedulingState } from './types';

export type CardStatus = 'new' | 'learning' | 'mastered';

/** Derived status shown to users: never reviewed / being learned / long interval reached. */
export function cardStatus(progress: Pick<SchedulingState, 'state' | 'intervalDays'>): CardStatus {
  if (progress.state === 'new') return 'new';
  if (progress.state === 'review' && progress.intervalDays >= SCHEDULER_CONFIG.masteredIntervalDays)
    return 'mastered';
  return 'learning';
}
