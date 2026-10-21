import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/components';
import { makeStyles, useTheme } from '@/theme';

import type { DifficultyLevel } from '../difficulty';

type Props = { level: DifficultyLevel; testID?: string };

/** "Medium" / "Difficult" / "Very difficult" chip. Renders nothing for level 0. */
export function DifficultyBadge({ level, testID }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles();
  if (level === 0) return null;
  const color = theme.colors.difficulty[level - 1];
  return (
    <View style={[styles.badge, { borderColor: color }]} testID={testID}>
      <Text variant="caption" style={{ color }}>
        {t(`difficulty.${level}`)}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  badge: {
    borderWidth: 1,
    borderRadius: theme.radii.full,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
}));
