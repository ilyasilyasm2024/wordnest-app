import { useMemo } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { useTheme } from './ThemeProvider';
import type { Theme } from './types';

/**
 * Creates a hook returning theme-aware styles, recomputed only when the theme changes.
 *
 *   const useStyles = makeStyles((theme) => ({ box: { backgroundColor: theme.colors.surface } }));
 *   const styles = useStyles();
 */
// RN 0.88's strict TypeScript API no longer exports StyleSheet.NamedStyles: same shape, from the public style types.
type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

export function makeStyles<T extends NamedStyles<T>>(factory: (theme: Theme) => T) {
  return function useStyles(): T {
    const theme = useTheme();
    return useMemo(() => StyleSheet.create(factory(theme)), [theme]);
  };
}
