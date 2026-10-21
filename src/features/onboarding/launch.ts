import { useDbQuery } from '@/db';

import { shouldOpenOnboarding } from './repository';

/**
 * True while the first-launch introduction should open. Jest replaces this module with
 * `false` (see jest.mocks.js) so screen tests start on a fresh database without it;
 * onboarding tests use the real one.
 */
export function useShouldOpenOnboarding(): boolean {
  return useDbQuery(['settings', 'decks'], shouldOpenOnboarding);
}
