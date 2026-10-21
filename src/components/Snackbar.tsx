import { useEffect } from 'react';
import { Pressable, View } from 'react-native';

import { makeStyles } from '@/theme';

import { Text } from './Text';

type Props = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onHide: () => void;
  /** Auto-hide delay in ms. */
  duration?: number;
  testID?: string;
};

/** Short message at the bottom with an optional action (e.g. Undo); hides itself. */
export function Snackbar({
  message,
  actionLabel,
  onAction,
  onHide,
  duration = 5000,
  testID,
}: Props) {
  const styles = useStyles();
  useEffect(() => {
    const timer = setTimeout(onHide, duration);
    return () => clearTimeout(timer);
    // Restart the timer only for a new message: callers pass an inline onHide each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message, duration]);

  return (
    <View style={styles.bar} accessibilityLiveRegion="polite" testID={testID}>
      <Text style={styles.message} color="inverse">
        {message}
      </Text>
      {actionLabel && onAction && (
        <Pressable
          onPress={() => {
            onAction();
            onHide();
          }}
          accessibilityRole="button"
          hitSlop={8}
          testID={testID ? `${testID}-action` : undefined}
        >
          <Text variant="button" style={styles.action}>
            {actionLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.text.primary,
  },
  message: { flex: 1 },
  action: { color: theme.colors.primaryMuted },
}));
