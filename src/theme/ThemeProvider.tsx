import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { themes, type ThemeName } from './themes';
import type { Theme } from './types';
import { useSystemColorScheme } from './useSystemColorScheme';

/** `system` follows the OS light/dark setting; any other value forces that theme. */
export type ThemePreference = 'system' | ThemeName;

type ThemeContextValue = {
  theme: Theme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

type Props = {
  children: ReactNode;
  /** Preference to start with (the app passes the stored one). */
  initialPreference?: ThemePreference;
  /** Called whenever the user changes the preference (the app persists it). */
  onPreferenceChange?: (preference: ThemePreference) => void;
};

export function AppThemeProvider({
  children,
  initialPreference = 'system',
  onPreferenceChange,
}: Props) {
  const systemScheme = useSystemColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(initialPreference);

  const value = useMemo<ThemeContextValue>(() => {
    const name: ThemeName = preference === 'system' ? systemScheme : preference;
    const setPreference = (next: ThemePreference) => {
      setPreferenceState(next);
      onPreferenceChange?.(next);
    };
    return { theme: themes[name], preference, setPreference };
  }, [preference, systemScheme, onPreferenceChange]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function useThemeContext(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('Theme hooks must be used inside <AppThemeProvider>.');
  }
  return context;
}

/** The active theme (colors, spacing, typography…). */
export function useTheme(): Theme {
  return useThemeContext().theme;
}

/** Read / change the user's theme preference. */
export function useThemePreference() {
  const { preference, setPreference } = useThemeContext();
  return { preference, setPreference };
}
