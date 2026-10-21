import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Amount added or removed per press (default 1). */
  step?: number;
  testID?: string;
};

/** A labelled number with − / + buttons (by `step`), clamped to [min, max]. */
export function Stepper({ label, value, min, max, onChange, step = 1, testID }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text variant="bodySmall" color="secondary" style={styles.label}>
        {label}
      </Text>
      <IconButton
        icon="remove-circle-outline"
        accessibilityLabel={t('settings.decrease', { label })}
        onPress={() => onChange(Math.max(min, value - step))}
        disabled={value <= min}
        testID={testID ? `${testID}-minus` : undefined}
      />
      <Text
        variant="subheading"
        align="center"
        style={styles.value}
        testID={testID ? `${testID}-value` : undefined}
      >
        {value}
      </Text>
      <IconButton
        icon="add-circle-outline"
        accessibilityLabel={t('settings.increase', { label })}
        onPress={() => onChange(Math.min(max, value + step))}
        disabled={value >= max}
        testID={testID ? `${testID}-plus` : undefined}
      />
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  label: { flex: 1 },
  value: { minWidth: 32 },
}));
