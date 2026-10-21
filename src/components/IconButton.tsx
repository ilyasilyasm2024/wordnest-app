import { Pressable } from 'react-native';

import { makeStyles } from '@/theme';

import { Icon, type IconName } from './Icon';
import type { TextColor } from './Text';

type Props = {
  icon: IconName;
  /** Required: icon-only buttons need a label for screen readers. */
  accessibilityLabel: string;
  onPress?: () => void;
  color?: TextColor;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  testID?: string;
};

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  color = 'primary',
  size = 'md',
  disabled = false,
  testID,
}: Props) {
  const styles = useStyles();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.base, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  base: { padding: theme.spacing.xs, borderRadius: theme.radii.full },
  pressed: { backgroundColor: theme.colors.surfaceAlt },
  disabled: { opacity: 0.4 },
}));
