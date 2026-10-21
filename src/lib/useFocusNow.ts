import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { now } from './time';

/**
 * The current time, refreshed every time the screen gains focus. Time-based queries ("what is due
 * now?") use it so counts update when the user comes back to a screen later.
 */
export function useFocusNow(): Date {
  const [at, setAt] = useState(now);
  useFocusEffect(
    useCallback(() => {
      setAt(now());
    }, []),
  );
  return at;
}
