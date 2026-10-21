import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { useTheme } from './ThemeProvider';
import type { Theme } from './types';

/**
 * Creates a hook returning theme-aware styles, recomputed only when the theme changes.
 *
 *   const useStyles = makeStyles((theme) => ({ box: { backgroundColor: theme.colors.surface } }));
 *   const styles = useStyles();
 */
export function makeStyles<T extends StyleSheet.NamedStyles<T>>(factory: (theme: Theme) => T) {
  return function useStyles(): T {
    const theme = useTheme();
    return useMemo(() => StyleSheet.create(factory(theme)), [theme]);
  };
}
