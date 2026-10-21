import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/components';
import { makeStyles, useTheme } from '@/theme';

import { formatInterval, RATINGS, type Rating } from '../scheduler';

type Props = {
  /** One entry per button to show (Leitner shows only Again and Good). */
  intervals: Partial<Record<Rating, number>>;
  /** Hide the "comes back in…" labels (practice: answers don't reschedule). */
  hideIntervals?: boolean;
  onRate: (rating: Rating) => void;
};

/** The answer buttons (four with SM-2, two with Leitner), each showing when the card returns. */
export function RatingButtons({ intervals, hideIntervals = false, onRate }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles();

  return (
    <View style={styles.row}>
      {RATINGS.filter((rating) => intervals[rating] !== undefined).map((rating) => {
        const { value, unit } = formatInterval(intervals[rating] ?? 0);
        const interval = t(`study.units.${unit}`, { value });
        const label = t(`study.ratings.${rating}`);
        const foreground = { color: theme.colors.onRating[rating] };
        return (
          <Pressable
            key={rating}
            testID={`rate-${rating}`}
            accessibilityRole="button"
            accessibilityLabel={hideIntervals ? label : `${label}, ${interval}`}
            onPress={() => onRate(rating)}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.colors.rating[rating] },
              pressed && styles.pressed,
            ]}
          >
            {!hideIntervals && (
              <Text variant="caption" style={foreground} testID={`rate-${rating}-interval`}>
                {interval}
              </Text>
            )}
            <Text variant="button" style={foreground}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', gap: theme.spacing.sm },
  button: {
    flex: 1,
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.md,
  },
  pressed: { opacity: 0.85 },
}));
