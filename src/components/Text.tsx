import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme, type TextVariant, type Theme } from '@/theme';

export type TextColor =
  | 'primary'
  | 'secondary'
  | 'muted'
  | 'inverse'
  | 'brand'
  | 'onPrimary'
  | 'onSuccess'
  | 'onDanger'
  | 'success'
  | 'danger'
  | 'warning';

export function resolveTextColor(theme: Theme, color: TextColor): string {
  const { colors } = theme;
  switch (color) {
    case 'brand':
      return colors.primary;
    case 'onPrimary':
      return colors.onPrimary;
    case 'onSuccess':
      return colors.onSuccess;
    case 'onDanger':
      return colors.onDanger;
    case 'success':
      return colors.success;
    case 'danger':
      return colors.danger;
    case 'warning':
      return colors.text.warning;
    default:
      return colors.text[color];
  }
}

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  color?: TextColor;
  align?: 'auto' | 'left' | 'center' | 'right';
};

/** Themed text. Pick size with `variant`, color with `color` — never raw font sizes or colors. */
export function Text({
  variant = 'body',
  color = 'primary',
  align = 'auto',
  style,
  ...rest
}: TextProps) {
  const theme = useTheme();
  return (
    <RNText
      style={[
        theme.typography[variant],
        { color: resolveTextColor(theme, color), textAlign: align },
        style,
      ]}
      {...rest}
    />
  );
}
