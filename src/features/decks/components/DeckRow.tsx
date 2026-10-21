import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/components';
import { formatInterval } from '@/features/study/scheduler';
import { makeStyles, useTheme } from '@/theme';

import { deckColor } from '../color';
import type { StudyCounts } from '@/features/study/repository';

import type { DeckWithCount } from '../repository';

type Props = {
  deck: DeckWithCount;
  /** What can be studied in this deck now. */
  counts?: StudyCounts;
  /** When the next review comes (shown when nothing is due now). */
  nextDueAt?: Date;
  /** "Now", to show the time left until `nextDueAt`. */
  now?: Date;
  onPress: () => void;
  /** Long press: quick actions (review, learn new words, method). */
  onLongPress?: () => void;
};

export function DeckRow({ deck, counts, nextDueAt, now, onPress, onLongPress }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles();

  return (
    <Pressable
      testID={`deck-row-${deck.id}`}
      accessibilityRole="button"
      accessibilityLabel={deck.name}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.colorBar, { backgroundColor: deckColor(theme, deck.color) }]} />
      <View style={styles.body}>
        <Text variant="subheading" numberOfLines={1}>
          {deck.name}
        </Text>
        <Text variant="bodySmall" color="secondary">
          {t('decks.languagePair', {
            source: t(`languages.${deck.sourceLang}`, { defaultValue: deck.sourceLang }),
            target: t(`languages.${deck.targetLang}`, { defaultValue: deck.targetLang }),
          })}
        </Text>
        <View style={styles.meta}>
          <Text variant="caption" color="muted" testID={`deck-row-${deck.id}-count`}>
            {t('decks.cardCount', { count: deck.cardCount })}
          </Text>
          {counts && counts.new > 0 && (
            <Text variant="caption" color="brand" testID={`deck-row-${deck.id}-new`}>
              {t('decks.newBadge', { count: counts.new })}
            </Text>
          )}
          {counts && deck.cardCount > 0 && counts.new + counts.due === 0 && (
            <Text variant="caption" color="muted" testID={`deck-row-${deck.id}-done`}>
              {t('decks.upToDate')}
            </Text>
          )}
          {counts && counts.due === 0 && nextDueAt && now && (
            <Text variant="caption" color="secondary" testID={`deck-row-${deck.id}-next`}>
              {(() => {
                const { value, unit } = formatInterval(nextDueAt.getTime() - now.getTime());
                return t('decks.nextReview', { interval: t(`study.units.${unit}`, { value }) });
              })()}
            </Text>
          )}
        </View>
      </View>
      {counts && counts.due > 0 ? (
        <View
          style={styles.dueBadge}
          accessibilityLabel={t('decks.dueBadge', { count: counts.due })}
          testID={`deck-row-${deck.id}-due`}
        >
          <Text variant="label" color="onDanger">
            {counts.due}
          </Text>
        </View>
      ) : (
        <Icon name="chevron-forward" color="muted" />
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.md,
  },
  pressed: { backgroundColor: theme.colors.surfaceAlt },
  colorBar: { width: 6, alignSelf: 'stretch', borderRadius: theme.radii.full },
  body: { flex: 1, gap: theme.spacing.xs },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md },
  dueBadge: {
    minWidth: theme.spacing.xl,
    height: theme.spacing.xl,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.danger,
  },
}));
