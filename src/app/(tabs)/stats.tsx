import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Card, Chip, EmptyState, Screen, Text } from '@/components';
import { BarChart } from '@/features/stats/components/BarChart';
import { Heatmap } from '@/features/stats/components/Heatmap';
import { useStatsData, useStatsDecks } from '@/features/stats/hooks';
import {
  accuracy,
  accuracyByDeck,
  forecast,
  heatmap,
  reviewsPerDay,
  statusTotals,
  type CardStatus,
} from '@/features/stats/stats';
import { DailyGoalCard } from '@/features/streak/components/DailyGoalCard';
import { useDailyProgress } from '@/features/streak/hooks';
import { useFocusNow } from '@/lib/useFocusNow';
import { makeStyles, useTheme } from '@/theme';

const ACTIVITY_DAYS = 30;
const FORECAST_DAYS = 14;
const STATUSES: readonly CardStatus[] = ['new', 'learning', 'mastered'];

export default function StatsScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const at = useFocusNow();
  const decks = useStatsDecks();
  const [deckId, setDeckId] = useState<string | undefined>(undefined);
  const scope = decks.some((deck) => deck.id === deckId) ? deckId : undefined;
  const data = useStatsData(scope);
  const daily = useDailyProgress(at);

  if (data.progress.length === 0 && data.reviews.length === 0) {
    return (
      <Screen title={t('stats.title')} testID="screen-stats">
        <EmptyState
          icon="stats-chart-outline"
          title={t('stats.emptyTitle')}
          message={t('stats.emptyMessage')}
          testID="stats-empty"
        />
      </Screen>
    );
  }

  const totals = statusTotals(data.progress);
  const activity = reviewsPerDay(data.reviews, at, ACTIVITY_DAYS);
  const activityTotal = activity.reduce((sum, day) => sum + day.count, 0);
  const since = new Date(at.getTime() - ACTIVITY_DAYS * 86_400_000);
  const recent = accuracy(data.reviews.filter((review) => review.reviewedAt >= since));
  const perDeck = accuracyByDeck(data.reviews);
  const upcoming = forecast(data.dueDates, at, FORECAST_DAYS);
  const upcomingTotal = upcoming.reduce((sum, day) => sum + day.count, 0);
  const statusColor: Record<CardStatus, string> = {
    new: theme.colors.primary,
    learning: theme.colors.warning,
    mastered: theme.colors.success,
  };

  return (
    <Screen title={t('stats.title')} scroll testID="screen-stats">
      {decks.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <Chip
            label={t('stats.allDecks')}
            selected={!scope}
            onPress={() => setDeckId(undefined)}
            testID="stats-deck-all"
          />
          {decks.map((deck) => (
            <Chip
              key={deck.id}
              label={deck.name}
              selected={scope === deck.id}
              onPress={() => setDeckId(deck.id)}
              testID={`stats-deck-${deck.id}`}
            />
          ))}
        </ScrollView>
      )}

      {!scope && <DailyGoalCard progress={daily} />}

      <Card testID="stats-totals">
        <Text variant="subheading">{t('stats.words', { count: totals.total })}</Text>
        <View style={styles.stack}>
          {STATUSES.map((status) =>
            totals[status] > 0 ? (
              <View
                key={status}
                style={[{ flex: totals[status], backgroundColor: statusColor[status] }]}
              />
            ) : null,
          )}
        </View>
        {STATUSES.map((status) => (
          <View key={status} style={styles.legendRow}>
            <View style={[styles.dot, { backgroundColor: statusColor[status] }]} />
            <Text variant="bodySmall" style={styles.grow}>
              {t(`stats.status.${status}`)}
            </Text>
            <Text variant="label" testID={`stats-${status}`}>
              {totals[status]}
            </Text>
          </View>
        ))}
        <Text variant="caption" color="muted">
          {t('stats.masteredHint')}
        </Text>
      </Card>

      <Card testID="stats-activity">
        <Text variant="subheading">{t('stats.activityTitle')}</Text>
        <Text variant="caption" color="secondary" testID="stats-activity-total">
          {t('stats.answersInDays', { count: activityTotal, days: ACTIVITY_DAYS })}
        </Text>
        <BarChart
          testID="stats-reviews"
          bars={activity.map((day) => ({
            key: day.day,
            value: day.count,
            accessibilityLabel: t('stats.heatDay', { day: day.day, count: day.count }),
          }))}
        />
        <View style={styles.axis}>
          <Text variant="caption" color="muted">
            {t('stats.daysAgo', { count: ACTIVITY_DAYS - 1 })}
          </Text>
          <Text variant="caption" color="muted">
            {t('stats.today')}
          </Text>
        </View>
        <Heatmap weeks={heatmap(data.reviews, at)} />
      </Card>

      <Card testID="stats-accuracy">
        <Text variant="subheading">{t('stats.accuracyTitle')}</Text>
        <Text variant="heading" testID="stats-accuracy-recent">
          {recent.percent === null ? '—' : `${recent.percent}%`}
        </Text>
        <Text variant="caption" color="secondary">
          {t('stats.accuracyHint', { days: ACTIVITY_DAYS })}
        </Text>
        {!scope &&
          decks.map((deck) => {
            const deckAccuracy = perDeck.get(deck.id);
            return deckAccuracy ? (
              <View key={deck.id} style={styles.legendRow}>
                <Text variant="bodySmall" style={styles.grow} numberOfLines={1}>
                  {deck.name}
                </Text>
                <Text variant="label" testID={`stats-accuracy-${deck.id}`}>
                  {`${deckAccuracy.percent}%`}
                </Text>
              </View>
            ) : null;
          })}
      </Card>

      <Card testID="stats-forecast">
        <Text variant="subheading">{t('stats.forecastTitle')}</Text>
        <Text variant="caption" color="secondary" testID="stats-forecast-total">
          {t('stats.forecastTotal', { count: upcomingTotal, days: FORECAST_DAYS })}
        </Text>
        <BarChart
          testID="stats-forecast-chart"
          bars={upcoming.map((day) => ({
            key: day.day,
            value: day.count,
            accessibilityLabel: t('stats.dueOn', { day: day.day, count: day.count }),
          }))}
        />
        <View style={styles.axis}>
          <Text variant="caption" color="muted">
            {t('stats.today')}
          </Text>
          <Text variant="caption" color="muted">
            {t('stats.inDays', { count: FORECAST_DAYS - 1 })}
          </Text>
        </View>
      </Card>

      <Card testID="stats-hardest">
        <Text variant="subheading">{t('stats.hardestTitle')}</Text>
        {data.hardest.length === 0 ? (
          <Text variant="bodySmall" color="secondary" testID="stats-hardest-none">
            {t('stats.hardestNone')}
          </Text>
        ) : (
          data.hardest.map((word) => (
            <View key={word.cardId} style={styles.legendRow} testID={`stats-hard-${word.cardId}`}>
              <Text variant="bodySmall" style={styles.grow} numberOfLines={1}>
                {word.term} → {word.translation}
              </Text>
              <Text variant="label" color="danger">
                {t('stats.lapses', { count: word.lapses })}
              </Text>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  chips: { gap: theme.spacing.sm },
  stack: {
    flexDirection: 'row',
    height: theme.spacing.sm,
    borderRadius: theme.radii.full,
    overflow: 'hidden',
    backgroundColor: theme.colors.surfaceAlt,
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  dot: { width: theme.spacing.sm, height: theme.spacing.sm, borderRadius: theme.radii.full },
  grow: { flex: 1 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
}));
