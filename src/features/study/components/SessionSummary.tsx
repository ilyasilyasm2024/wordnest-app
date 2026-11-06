import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Button, Card, Icon, Text } from '@/components';
import type { Card as CardRow } from '@/db/schema';
import { formatDuration, formatPercent } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { DifficultyLevel } from '../difficulty';
import { formatInterval } from '../scheduler';
import type { SessionSummary as Summary } from '../session';
import { DifficultyBadge } from './DifficultyBadge';

export type MissedWord = {
  card: CardRow;
  mistakes: number;
  level: DifficultyLevel;
  nextDueAt: Date | null;
};

type Props = {
  summary: Summary;
  missed: readonly MissedWord[];
  now: Date;
  onDone: () => void;
  /** Words whose last answer was "again" in this round, and how to review them once more. */
  forgottenCount?: number;
  onRetry?: () => void;
  /** 1 for the session itself, then 2, 3… for each round of the missed words. */
  round?: number;
};

export function SessionSummary({
  summary,
  missed,
  now,
  onDone,
  forgottenCount = 0,
  onRetry,
  round = 1,
}: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const stats: [string, string, string][] = [
    ['summary-cards', t('study.doneCards'), String(summary.cards)],
    ['summary-accuracy', t('study.doneAccuracy'), formatPercent(summary.accuracy)],
    ['summary-time', t('study.doneTime'), formatDuration(summary.durationMs)],
  ];
  const nextReview = (at: Date | null) => {
    if (!at) return null;
    const { value, unit } = formatInterval(at.getTime() - now.getTime());
    return t('study.nextReview', { interval: t(`study.units.${unit}`, { value }) });
  };

  return (
    <ScrollView contentContainerStyle={styles.container} testID="study-summary">
      <Icon name="trophy-outline" size="xl" color="brand" />
      <Text variant="title" align="center">
        {t('study.doneTitle')}
      </Text>
      <Text color="secondary" align="center" testID="summary-round-done">
        {t('study.roundDone')}
      </Text>
      <Card style={styles.block}>
        {stats.map(([testID, label, value]) => (
          <View key={testID} style={styles.stat}>
            <Text color="secondary">{label}</Text>
            <Text variant="subheading" testID={testID}>
              {value}
            </Text>
          </View>
        ))}
      </Card>

      {missed.length > 0 && (
        <Card style={styles.block} testID="summary-missed">
          <Text variant="subheading">{t('study.missedTitle')}</Text>
          {missed.map(({ card, mistakes, level, nextDueAt }) => (
            <View key={card.id} style={styles.missed} testID={`missed-${card.id}`}>
              <View style={styles.missedHeader}>
                <Text variant="body" style={styles.term} numberOfLines={1}>
                  {card.term}
                </Text>
                <DifficultyBadge level={level} testID={`missed-${card.id}-badge`} />
              </View>
              <Text variant="caption" color="secondary" numberOfLines={1}>
                {card.translation}
              </Text>
              <View style={styles.missedMeta}>
                <Text variant="caption" color="danger" testID={`missed-${card.id}-count`}>
                  {t('study.missedCount', { count: mistakes })}
                </Text>
                <Text variant="caption" color="brand" testID={`missed-${card.id}-next`}>
                  {nextReview(nextDueAt)}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      )}

      {forgottenCount > 0 && onRetry ? (
        <Card style={styles.block} testID="study-retry-prompt">
          <Text variant="subheading" align="center">
            {t(round > 1 ? 'study.retryPromptAgain' : 'study.retryPrompt', {
              count: forgottenCount,
            })}
          </Text>
          <Button
            label={t('study.retryForgotten', { count: forgottenCount })}
            icon="refresh-outline"
            onPress={onRetry}
            fullWidth
            testID="study-retry"
          />
          <Button
            label={t('study.finishSession')}
            variant="secondary"
            onPress={onDone}
            fullWidth
            testID="study-done"
          />
        </Card>
      ) : (
        <Button label={t('study.done')} onPress={onDone} fullWidth testID="study-done" />
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: theme.spacing.lg },
  block: { alignSelf: 'stretch' },
  stat: { flexDirection: 'row', justifyContent: 'space-between' },
  missed: {
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  missedHeader: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  term: { flex: 1 },
  missedMeta: { flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.sm },
}));
