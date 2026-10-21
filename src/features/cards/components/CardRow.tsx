import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon, IconButton, Text } from '@/components';
import type { Card, Tag } from '@/db/schema';
import { DifficultyBadge } from '@/features/study/components/DifficultyBadge';
import { SpeakButton } from '@/features/tts/SpeakButton';
import type { DifficultyLevel } from '@/features/study/difficulty';
import { makeStyles } from '@/theme';

type Props = {
  card: Card;
  /** Difficulty badge level (0 = none). */
  level?: DifficultyLevel;
  /** Deck source language, for the pronunciation button. */
  language: string;
  tags?: readonly Tag[];
  /** Shown in cross-deck lists (global search). */
  deckName?: string;
  /** Selection mode: shows a checkbox and the selected state. */
  selecting?: boolean;
  selected?: boolean;
  onLongPress?: () => void;
  /** When given, shows a star to add / remove the word from favorites. */
  onToggleFavorite?: () => void;
  onPress: () => void;
};

export function CardRow({
  card,
  level = 0,
  language,
  tags = [],
  deckName,
  selecting = false,
  selected = false,
  onLongPress,
  onToggleFavorite,
  onPress,
}: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <Pressable
      testID={`card-row-${card.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${card.term}, ${card.translation}`}
      accessibilityState={selecting ? { selected } : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, selected && styles.selected]}
    >
      {selecting && (
        <Icon
          name={selected ? 'checkbox' : 'square-outline'}
          color={selected ? 'brand' : 'muted'}
          testID={`card-row-${card.id}-check`}
        />
      )}
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text variant="subheading" numberOfLines={1} style={styles.term}>
            {card.term}
          </Text>
          <DifficultyBadge level={level} testID={`card-row-${card.id}-badge`} />
        </View>
        <Text variant="bodySmall" color="secondary" numberOfLines={1}>
          {card.translation}
        </Text>
        {deckName ? (
          <Text
            variant="caption"
            color="muted"
            numberOfLines={1}
            testID={`card-row-${card.id}-deck`}
          >
            {deckName}
          </Text>
        ) : null}
        {tags.length > 0 && (
          <Text
            variant="caption"
            color="brand"
            numberOfLines={1}
            testID={`card-row-${card.id}-tags`}
          >
            {tags.map((tag) => `#${tag.name}`).join('  ')}
          </Text>
        )}
      </View>
      {!selecting && (
        <>
          {onToggleFavorite && (
            <IconButton
              icon={card.isFavorite ? 'star' : 'star-outline'}
              color={card.isFavorite ? 'warning' : 'muted'}
              size="sm"
              accessibilityLabel={card.isFavorite ? t('cards.unfavorite') : t('cards.favorite')}
              onPress={onToggleFavorite}
              testID={`card-row-${card.id}-fav`}
            />
          )}
          <SpeakButton
            text={card.term}
            language={language}
            size="sm"
            testID={`card-row-${card.id}-speak`}
          />
          <Icon name="chevron-forward" size="sm" color="muted" />
        </>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  pressed: { backgroundColor: theme.colors.surfaceAlt },
  selected: { backgroundColor: theme.colors.primaryMuted },
  body: { flex: 1, gap: theme.spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  term: { flexShrink: 1 },
}));
