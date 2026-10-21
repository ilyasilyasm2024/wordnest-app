import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { makeStyles } from '@/theme';

import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Props = {
  /** Key for test IDs: the header is `section-<section>`. */
  section: string;
  title: string;
  icon: IconName;
  /** Short current value shown under the title (e.g. "On · every 5 min"). */
  summary?: string;
  defaultOpen?: boolean;
  testID?: string;
  children: ReactNode;
};

/** A card that shows only its title until tapped (Settings sections). */
export function CollapsibleCard({
  section,
  title,
  icon,
  summary,
  defaultOpen = false,
  testID,
  children,
}: Props) {
  const styles = useStyles();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card testID={testID} style={styles.card}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}
        testID={`section-${section}`}
      >
        <View style={styles.iconBox}>
          <Icon name={icon} color="brand" />
        </View>
        <View style={styles.titles}>
          <Text variant="subheading">{title}</Text>
          {summary ? (
            <Text
              variant="caption"
              color="secondary"
              numberOfLines={1}
              testID={`section-${section}-summary`}
            >
              {summary}
            </Text>
          ) : null}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="sm" color="muted" />
      </Pressable>
      {open && <View style={styles.body}>{children}</View>}
    </Card>
  );
}

const useStyles = makeStyles((theme) => ({
  card: { padding: 0, gap: 0, overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
  },
  pressed: { backgroundColor: theme.colors.surfaceAlt },
  iconBox: {
    width: theme.iconSizes.lg + theme.spacing.sm,
    height: theme.iconSizes.lg + theme.spacing.sm,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryMuted,
  },
  titles: { flex: 1, gap: theme.spacing.xs / 2 },
  body: {
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
  },
}));
