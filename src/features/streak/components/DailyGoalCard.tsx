import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Icon, Text } from '@/components';
import { makeStyles } from '@/theme';

import type { DailyProgress } from '../streak';

/** "12 / 20 today" with a progress bar, and the 🔥 streak. */
export function DailyGoalCard({ progress }: { progress: DailyProgress }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const ratio = Math.min(1, progress.today / progress.goal);

  return (
    <Card testID="daily-goal-card">
      <View style={styles.row}>
        <Text variant="subheading" style={styles.grow} testID="daily-goal-progress">
          {t('streak.progress', { done: progress.today, goal: progress.goal })}
        </Text>
        <Icon name="flame" color={progress.currentStreak > 0 ? 'warning' : 'muted'} />
        <Text variant="label" testID="streak-current">
          {t('streak.days', { count: progress.currentStreak })}
        </Text>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{
          min: 0,
          max: progress.goal,
          now: Math.min(progress.today, progress.goal),
        }}
      >
        <View style={[progress.goalMet ? styles.fillDone : styles.fill, { flex: ratio }]} />
        <View style={{ flex: 1 - ratio }} />
      </View>
      <Text
        variant="caption"
        color={progress.goalMet ? 'success' : 'secondary'}
        testID="daily-goal-status"
      >
        {progress.goalMet
          ? t('streak.goalMet')
          : t('streak.remaining', { count: progress.remaining })}
        {progress.longestStreak > 0
          ? ` · ${t('streak.best', { count: progress.longestStreak })}`
          : ''}
      </Text>
    </Card>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  grow: { flex: 1 },
  track: {
    flexDirection: 'row',
    height: theme.spacing.sm,
    borderRadius: theme.radii.full,
    overflow: 'hidden',
    backgroundColor: theme.colors.surfaceAlt,
  },
  fill: { backgroundColor: theme.colors.primary },
  fillDone: { backgroundColor: theme.colors.success },
}));
