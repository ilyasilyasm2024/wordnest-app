import type { ReactNode } from 'react';
import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Props = {
  icon: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
  /** Extra content under the message (e.g. details). */
  children?: ReactNode;
};

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  testID,
  children,
}: Props) {
  const styles = useStyles();
  return (
    <View style={styles.container} testID={testID}>
      <Icon name={icon} size="xl" color="muted" />
      <Text variant="heading" align="center">
        {title}
      </Text>
      {message && (
        <Text variant="body" color="secondary" align="center">
          {message}
        </Text>
      )}
      {children}
      {actionLabel && onAction && (
        <Button
          label={actionLabel}
          onPress={onAction}
          testID={testID ? `${testID}-action` : undefined}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.xl,
  },
}));
