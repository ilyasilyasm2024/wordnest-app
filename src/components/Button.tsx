import { ActivityIndicator, Pressable, View } from 'react-native';

import { makeStyles, useTheme, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  testID?: string;
};

export function buttonColors(theme: Theme, variant: ButtonVariant) {
  const { colors } = theme;
  switch (variant) {
    case 'primary':
      return { background: colors.primary, foreground: colors.onPrimary, border: colors.primary };
    case 'secondary':
      return { background: colors.surface, foreground: colors.primary, border: colors.border };
    case 'ghost':
      return { background: 'transparent', foreground: colors.primary, border: 'transparent' };
    case 'danger':
      return { background: colors.danger, foreground: colors.onDanger, border: colors.danger };
  }
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  loading = false,
  fullWidth = false,
  testID,
}: Props) {
  const theme = useTheme();
  const styles = useStyles();
  const palette = buttonColors(theme, variant);
  const inactive = disabled || loading;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[size],
        { backgroundColor: palette.background, borderColor: palette.border },
        fullWidth && styles.fullWidth,
        pressed && styles.pressed,
        inactive && styles.inactive,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={palette.foreground} />
        ) : (
          icon && <Icon name={icon} size="sm" color={{ value: palette.foreground }} />
        )}
        <Text variant="button" style={{ color: palette.foreground }}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  base: {
    borderRadius: theme.radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  sm: { paddingVertical: theme.spacing.xs, paddingHorizontal: theme.spacing.md },
  md: { paddingVertical: theme.spacing.md, paddingHorizontal: theme.spacing.lg },
  lg: { paddingVertical: theme.spacing.lg, paddingHorizontal: theme.spacing.xl },
  fullWidth: { alignSelf: 'stretch' },
  pressed: { opacity: 0.85 },
  inactive: { opacity: 0.5 },
  content: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
}));
