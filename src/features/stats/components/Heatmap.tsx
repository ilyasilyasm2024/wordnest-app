import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

import type { HeatDay } from '../stats';

/** Columns of 7 days (oldest column first), each square shaded by how much was studied. */
export function Heatmap({ weeks }: { weeks: readonly (readonly HeatDay[])[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.grid} testID="stats-heatmap">
      {weeks.map((week) => (
        <View key={week[0]?.day} style={styles.week}>
          {week.map((cell) => (
            <View
              key={cell.day}
              style={[styles.cell, { backgroundColor: theme.colors.heat[cell.level] }]}
              accessible
              accessibilityLabel={t('stats.heatDay', { day: cell.day, count: cell.count })}
              testID={`heat-${cell.day}`}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  grid: { flexDirection: 'row', gap: theme.spacing.xs, alignSelf: 'center' },
  week: { gap: theme.spacing.xs },
  cell: { width: theme.sizes.heatCell, height: theme.sizes.heatCell, borderRadius: theme.radii.sm },
}));
