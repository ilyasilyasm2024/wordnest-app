import { useColorScheme } from 'react-native';

import type { ColorScheme } from './types';

/** The OS color scheme, normalized to light/dark. Isolated in its own module so tests can mock it. */
export function useSystemColorScheme(): ColorScheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}
