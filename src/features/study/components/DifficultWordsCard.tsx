import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Card, Text } from '@/components';
import { makeStyles, useTheme } from '@/theme';

import { DIFFICULTY_LEVELS, type DifficultyLevel } from '../difficulty';
import { useDifficultyCounts } from '../hooks';

type Props = {
  /** Starts a friendly review of the words with this badge. */
  onReview: (level: DifficultyLevel) => void;
};

/** Review tab: the difficulty badges with their word counts; tap one to review those words. */
export function DifficultWordsCard({ onReview }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles();
  const counts = useDifficultyCounts();
  const total = counts[1] + counts[2] + counts[3];

  return (
    <Card testID="difficult-words">
      <Text variant="subheading">{t('review.difficultTitle')}</Text>
      <Text variant="caption" color="secondary">
        {total === 0 ? t('review.difficultNone') : t('review.difficultHint')}
      </Text>
      <View style={styles.row}>
        {DIFFICULTY_LEVELS.map((level) => {
          const color = theme.colors.difficulty[level - 1];
          const count = counts[level];
          return (
            <Pressable
              key={level}
              accessibilityRole="button"
              accessibilityLabel={`${t(`difficulty.${level}`)}, ${count}`}
              accessibilityState={{ disabled: count === 0 }}
              disabled={count === 0}
              onPress={() => onReview(level)}
              style={({ pressed }) => [
                styles.badge,
                { borderColor: color },
                count === 0 && styles.disabled,
                pressed && styles.pressed,
              ]}
              testID={`review-level-${level}`}
            >
              <Text variant="heading" style={{ color }}>
                {count}
              </Text>
              <Text variant="caption" style={{ color }} align="center">
                {t(`difficulty.${level}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', gap: theme.spacing.sm },
  badge: {
    flex: 1,
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.md,
    borderWidth: 1,
    borderRadius: theme.radii.lg,
  },
  disabled: { opacity: 0.4 },
  pressed: { backgroundColor: theme.colors.surfaceAlt },
}));
