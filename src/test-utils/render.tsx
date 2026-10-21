import { render, type RenderOptions } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DbProvider, type AppDatabase } from '@/db';
import { initI18n } from '@/i18n';
import { AppThemeProvider, type ThemePreference } from '@/theme';

import { createTestDb } from './db';

const SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

type Options = RenderOptions & {
  themePreference?: ThemePreference;
  /** Database to provide; defaults to a fresh in-memory one. */
  db?: AppDatabase;
};

/** Renders `ui` inside the app providers (database, theme, i18n in English, safe area). */
export function renderWithProviders(
  ui: ReactElement,
  { themePreference = 'light', db = createTestDb(), ...options }: Options = {},
) {
  const i18n = initI18n('en');
  if (i18n.language !== 'en') i18n.changeLanguage('en');
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
        <DbProvider db={db}>
          <I18nextProvider i18n={i18n}>
            <AppThemeProvider initialPreference={themePreference}>{children}</AppThemeProvider>
          </I18nextProvider>
        </DbProvider>
      </SafeAreaProvider>
    );
  }
  return render(ui, { wrapper: Wrapper, ...options });
}
