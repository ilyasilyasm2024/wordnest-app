import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getDatabase } from './client';
import { DbProvider } from './DbProvider';
import migrations from './migrations/migrations';

/**
 * Opens the device database and applies pending migrations before rendering the app.
 * The splash screen stays visible meanwhile. Rendered above the theme and i18n providers,
 * so the error fallback uses plain, unthemed components on purpose.
 */
export function DatabaseGate({ children }: { children: ReactNode }) {
  const db = getDatabase();
  const { success, error } = useMigrations(db, migrations);

  useEffect(() => {
    if (success || error) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [success, error]);

  if (error) {
    return (
      <View style={styles.error}>
        <Text>Database error: {error.message}</Text>
      </View>
    );
  }
  if (!success) {
    return null;
  }
  return <DbProvider db={db}>{children}</DbProvider>;
}

const styles = StyleSheet.create({
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
