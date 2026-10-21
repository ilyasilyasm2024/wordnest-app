import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { makeStyles } from '@/theme';

import { Text } from './Text';

type Props = {
  children: ReactNode;
  title?: string;
  /** Rendered at the end of the title row (e.g. an "add" button). */
  headerRight?: ReactNode;
  scroll?: boolean;
  /** Safe-area edges to pad. Tab screens skip the bottom (the tab bar handles it). */
  edges?: Edge[];
  testID?: string;
};

/** Root container for every screen: themed background, safe area, optional title and scrolling. */
export function Screen({
  children,
  title,
  headerRight,
  scroll = false,
  edges = ['top'],
  testID,
}: Props) {
  const styles = useStyles();
  const header = title ? (
    <View style={styles.header}>
      <Text variant="title" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {headerRight}
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={edges} testID={testID}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content}>
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill]}>
          {header}
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((theme) => ({
  safeArea: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.lg, gap: theme.spacing.md },
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  title: { flexShrink: 1 },
}));
