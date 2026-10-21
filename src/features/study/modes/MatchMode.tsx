import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, Icon, Text } from '@/components';
import type { Card, Deck, Rating } from '@/db/schema';
import { now } from '@/lib/time';
import { normalizeForCompare } from '@/lib/text';
import { makeStyles } from '@/theme';

import type { QueueItem } from '../session';
import {
  createMatchBoard,
  isBoardComplete,
  MATCH_BOARD_MIN,
  matchRatings,
  matchReducer,
  type MatchPair,
  type MatchTile,
} from './match';
import { cardSides } from './sides';

type Props = {
  /** The next queued cards (up to the board size). */
  batch: readonly { item: QueueItem; card: Card; deck: Deck }[];
  /** Cards in scope, to fill a small board with unscored pairs. */
  pool: readonly Card[];
  onComplete: (results: { progressId: string; rating: Rating }[], durationMs: number) => void;
};

function buildPairs(batch: Props['batch'], pool: Props['pool']): MatchPair[] {
  const pairs: MatchPair[] = batch.map(({ item, card, deck }) => {
    const sides = cardSides(card, item.direction, deck);
    return { key: item.progressId, prompt: sides.prompt, answer: sides.answer, scored: true };
  });
  const used = new Set(pairs.map((pair) => normalizeForCompare(pair.answer)));
  const inBatch = new Set(batch.map(({ card }) => card.id));
  for (const card of pool) {
    if (pairs.length >= MATCH_BOARD_MIN) break;
    const answer = normalizeForCompare(card.translation);
    if (inBatch.has(card.id) || used.has(answer)) continue;
    used.add(answer);
    pairs.push({
      key: `filler-${card.id}`,
      prompt: card.term,
      answer: card.translation,
      scored: false,
    });
  }
  return pairs;
}

/** Match pairs: tap a word, then its translation. Mistakes lower that card's rating. */
export function MatchMode({ batch, pool, onComplete }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [startedAt] = useState(() => now());
  const [board, setBoard] = useState(() => createMatchBoard(buildPairs(batch, pool), Math.random));
  const complete = isBoardComplete(board);
  const total = board.pairs.length;
  const done = board.matched.length / 2;

  const finish = () => {
    const elapsed = now().getTime() - startedAt.getTime();
    onComplete(
      matchRatings(board, elapsed).map(({ key, rating }) => ({ progressId: key, rating })),
      elapsed,
    );
  };

  const tile = (side: 'left' | 'right', item: MatchTile, index: number) => {
    const matched = board.matched.includes(item.id);
    const selected = (side === 'left' ? board.selectedLeft : board.selectedRight) === item.id;
    const wrong = board.mismatch?.includes(item.id) ?? false;
    const color = selected ? 'onPrimary' : wrong ? 'onDanger' : matched ? 'muted' : 'primary';
    return (
      <Pressable
        key={item.id}
        testID={`match-${side}-${index}`}
        accessibilityRole="button"
        accessibilityState={{ selected, disabled: matched }}
        disabled={matched}
        onPress={() =>
          setBoard((current) => matchReducer(current, { type: 'select', side, tileId: item.id }))
        }
        style={[
          styles.tile,
          selected && styles.selected,
          wrong && styles.wrong,
          matched && styles.matched,
        ]}
      >
        <Text
          variant="bodySmall"
          color={color}
          align="center"
          testID={`match-${side}-${index}-text`}
        >
          {item.text}
        </Text>
      </Pressable>
    );
  };

  return (
    <>
      <View style={styles.header}>
        <Text variant="label" color="secondary">
          {t('study.match.prompt')}
        </Text>
        <Text variant="label" color="brand" testID="match-progress">
          {t('study.match.progress', { done, total })}
        </Text>
      </View>
      <View style={styles.board}>
        <View style={styles.column}>{board.left.map((item, i) => tile('left', item, i))}</View>
        <View style={styles.column}>{board.right.map((item, i) => tile('right', item, i))}</View>
      </View>
      {complete && (
        <View style={styles.footer}>
          <View style={styles.done}>
            <Icon name="sparkles-outline" color="success" />
            <Text variant="subheading" color="success" testID="match-done">
              {t('study.match.done')}
            </Text>
          </View>
          <Button
            label={t('study.match.continue')}
            onPress={finish}
            fullWidth
            testID="match-continue"
          />
        </View>
      )}
    </>
  );
}

const useStyles = makeStyles((theme) => ({
  header: { gap: theme.spacing.xs },
  board: { flex: 1, flexDirection: 'row', gap: theme.spacing.sm },
  column: { flex: 1, gap: theme.spacing.sm },
  tile: {
    minHeight: 56,
    justifyContent: 'center',
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  selected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  wrong: { backgroundColor: theme.colors.danger, borderColor: theme.colors.danger },
  matched: {
    borderColor: theme.colors.success,
    backgroundColor: theme.colors.surfaceAlt,
    opacity: 0.6,
  },
  footer: { gap: theme.spacing.sm },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
}));
