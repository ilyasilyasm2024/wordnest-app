import { View } from 'react-native';

import { makeStyles } from '@/theme';

export type Bar = { key: string; value: number; accessibilityLabel: string };

/** Simple vertical bars scaled to the biggest value (no axis; callers add labels around it). */
export function BarChart({ bars, testID }: { bars: readonly Bar[]; testID: string }) {
  const styles = useStyles();
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  return (
    <View style={styles.chart} testID={testID}>
      {bars.map((bar) => (
        <View
          key={bar.key}
          style={styles.column}
          accessible
          accessibilityLabel={bar.accessibilityLabel}
          testID={`${testID}-${bar.key}`}
        >
          <View style={{ flex: 1 - bar.value / max }} />
          <View style={[styles.bar, { flex: bar.value / max }]} />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  chart: { flexDirection: 'row', height: theme.sizes.chartHeight, gap: theme.spacing.xs },
  column: { flex: 1 },
  bar: {
    backgroundColor: theme.colors.primary,
    borderTopLeftRadius: theme.radii.sm,
    borderTopRightRadius: theme.radii.sm,
  },
}));
