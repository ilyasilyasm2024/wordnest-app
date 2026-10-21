import type { Theme } from '../types';
import { darkTheme } from './dark';
import { lightTheme } from './light';

/** Registry of all themes. To add a theme, create a file next to this one and register it here. */
export const themes = {
  light: lightTheme,
  dark: darkTheme,
} as const satisfies Record<string, Theme>;

export type ThemeName = keyof typeof themes;

export { darkTheme, lightTheme };
