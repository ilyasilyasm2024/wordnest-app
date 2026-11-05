import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useTheme } from '@/theme';

import { resolveTextColor, type TextColor } from './Text';

export type IconName = ComponentProps<typeof Ionicons>['name'];
// @expo/vector-icons still types colors with the pre-0.88 React Native ColorValue.
type IoniconsColor = ComponentProps<typeof Ionicons>['color'];

type Props = {
  name: IconName;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** A theme text color, or an explicit color that already comes from the theme. */
  color?: TextColor | { value: ColorValue };
  testID?: string;
};

export function Icon({ name, size = 'md', color = 'primary', testID }: Props) {
  const theme = useTheme();
  const resolved = typeof color === 'string' ? resolveTextColor(theme, color) : color.value;
  return (
    <Ionicons
      name={name}
      size={theme.iconSizes[size]}
      color={resolved as IoniconsColor}
      testID={testID}
    />
  );
}
