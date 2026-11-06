// Must be the first import: configures react-native-screens before any screen renders.
import '@/lib/screensWorkarounds';
// Defines the background refill of notifications as soon as the bundle loads.
import '@/features/reminders/background';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useDb } from '@/db';
import { DatabaseGate } from '@/db/DatabaseGate';
import { useImageCleanup } from '@/features/cards/hooks';
import { useReminderSync } from '@/features/reminders/hooks';
import { useStarterImagesRestore } from '@/features/starter/hooks';
import { useSyncRunner } from '@/features/sync/hooks';
import { UpdatePrompt } from '@/features/update/components/UpdatePrompt';
import { getSetting, setSetting } from '@/features/settings/repository';
import { detectDeviceLanguage, initI18n, languageFor, switchLanguage } from '@/i18n';
import { formPresentation } from '@/lib/navigation';
import { now } from '@/lib/time';
import { AppThemeProvider, useTheme, type ThemePreference } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

initI18n();

/** Theme provider that starts from the stored preference and saves every change. */
function PersistedThemeProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [initialPreference] = useState(() => getSetting(db, 'themePreference'));
  const savePreference = useCallback(
    (preference: ThemePreference) => setSetting(db, 'themePreference', preference, now()),
    [db],
  );
  return (
    <AppThemeProvider initialPreference={initialPreference} onPreferenceChange={savePreference}>
      {children}
    </AppThemeProvider>
  );
}

/** Shows the app in the language chosen in Settings (read once, before the first screen renders). */
function PersistedLanguage({ children }: { children: ReactNode }) {
  const db = useDb();
  useState(() => switchLanguage(languageFor(getSetting(db, 'language'), detectDeviceLanguage())));
  return children;
}

/** Feeds our theme colors to React Navigation (headers, tab bar, screen backgrounds). */
function NavigationThemeBridge({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.text.primary,
      border: theme.colors.border,
      notification: theme.colors.danger,
    },
  };
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeProvider>
  );
}

function RootStack() {
  const { t } = useTranslation();
  useImageCleanup();
  useStarterImagesRestore();
  useReminderSync();
  useSyncRunner();
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="deck/new"
        options={{ title: t('decks.newTitle'), presentation: formPresentation() }}
      />
      <Stack.Screen name="deck/[deckId]/index" options={{ title: '' }} />
      <Stack.Screen name="deck/[deckId]/edit" options={{ title: t('decks.editTitle') }} />
      <Stack.Screen
        name="deck/[deckId]/card/new"
        options={{ title: t('cards.newTitle'), presentation: formPresentation() }}
      />
      <Stack.Screen name="deck/[deckId]/card/[cardId]" options={{ title: t('cards.editTitle') }} />
      <Stack.Screen name="study" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="tags" options={{ title: t('tags.title') }} />
      <Stack.Screen name="search" options={{ title: t('search.title') }} />
      <Stack.Screen name="import" options={{ title: t('importExport.importTitle') }} />
      <Stack.Screen name="starter" options={{ title: t('starter.title') }} />
      <Stack.Screen name="share-deck" options={{ title: t('share.title') }} />
      <Stack.Screen name="ai-deck" options={{ title: t('ai.deckTitle') }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="theme-preview" options={{ title: t('themePreview.title') }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <DatabaseGate>
      <PersistedLanguage>
        <PersistedThemeProvider>
          <NavigationThemeBridge>
            <RootStack />
            <UpdatePrompt />
          </NavigationThemeBridge>
        </PersistedThemeProvider>
      </PersistedLanguage>
    </DatabaseGate>
  );
}
