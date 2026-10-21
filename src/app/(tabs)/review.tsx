import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, Card, EmptyState, Icon, Screen, Text } from '@/components';
import { useDecks } from '@/features/decks/hooks';
import { ALL_DECKS_SCOPE } from '@/features/settings/repository';
import { DifficultWordsCard } from '@/features/study/components/DifficultWordsCard';
import { ModePicker } from '@/features/study/components/ModePicker';
import {
  useLastStudyMode,
  useStudyCountsByDeck,
  useStudyOutlook,
  useTotalStudyCounts,
} from '@/features/study/hooks';
import { resolveMode } from '@/features/study/modes';
import { formatInterval } from '@/features/study/scheduler';
import { useFocusNow } from '@/lib/useFocusNow';
import { makeStyles } from '@/theme';

export default function ReviewScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useStyles();
  const at = useFocusNow();
  const counts = useTotalStudyCounts(at);
  const outlook = useStudyOutlook(at);
  const total = counts.due + counts.new;
  const lastMode = useLastStudyMode(ALL_DECKS_SCOPE);
  const mode = resolveMode(lastMode.mode, outlook.totalCards);
  const decks = useDecks();
  const perDeck = useStudyCountsByDeck(at);
  /** Decks with something to study now, most reviews first. */
  const decksToReview = decks
    .map((deck) => ({ deck, counts: perDeck[deck.id] ?? { due: 0, new: 0 } }))
    .filter(({ counts: c }) => c.due + c.new > 0)
    .sort((a, b) => b.counts.due - a.counts.due || b.counts.new - a.counts.new);
  const reviewLevel = (level: number) =>
    router.push({ pathname: '/study', params: { mode, level: String(level) } });
  const nextInterval = outlook.nextDueAt
    ? formatInterval(outlook.nextDueAt.getTime() - at.getTime())
    : null;

  return (
    <Screen title={t('review.title')} scroll={total > 0} testID="screen-review">
      {outlook.totalCards === 0 ? (
        <EmptyState
          icon="albums-outline"
          title={t('review.noCardsTitle')}
          message={t('review.noCardsMessage')}
          actionLabel={t('review.goToDecks')}
          onAction={() => router.navigate('/')}
          testID="review-no-cards"
        />
      ) : total === 0 ? (
        <EmptyState
          icon="checkmark-done-outline"
          title={t('review.allDoneTitle')}
          message={t('review.allDoneMessage')}
          testID="review-all-done"
        >
          {nextInterval && (
            <Text variant="subheading" color="brand" align="center" testID="review-next-due">
              {t('review.nextDue', {
                interval: t(`study.units.${nextInterval.unit}`, { value: nextInterval.value }),
              })}
            </Text>
          )}
          {outlook.newWaiting > 0 && (
            <Text color="secondary" align="center" testID="review-new-waiting">
              {t('review.newWaiting', { count: outlook.newWaiting })}
            </Text>
          )}
          {outlook.totalCards > 0 && (
            <Button
              label={t('study.practice')}
              icon="refresh-outline"
              variant="secondary"
              onPress={() => router.push({ pathname: '/study', params: { mode, practice: '1' } })}
              testID="review-practice"
            />
          )}
          <DifficultWordsCard onReview={reviewLevel} />
        </EmptyState>
      ) : (
        <View style={styles.content}>
          <Card style={styles.card}>
            <Text variant="label" color="secondary">
              {t('review.todayTitle')}
            </Text>
            <Text variant="display" testID="review-total">
              {total}
            </Text>
            <Text color="secondary">{t('review.total', { count: total })}</Text>
            <View style={styles.breakdown}>
              <View style={styles.stat}>
                <Text variant="heading" color="brand" testID="review-new">
                  {counts.new}
                </Text>
                <Text variant="caption" color="secondary">
                  {t('review.newLabel')}
                </Text>
              </View>
              <View style={styles.stat}>
                <Text variant="heading" color="success" testID="review-due">
                  {counts.due}
                </Text>
                <Text variant="caption" color="secondary">
                  {t('review.dueLabel')}
                </Text>
              </View>
            </View>
          </Card>
          <ModePicker value={mode} onChange={lastMode.setMode} cardCount={outlook.totalCards} />
          <Button
            label={t('review.studyAll')}
            icon="school-outline"
            size="lg"
            fullWidth
            onPress={() => router.push({ pathname: '/study', params: { mode } })}
            testID="study-all"
          />
          <DifficultWordsCard onReview={reviewLevel} />
          <View style={styles.decks} testID="review-decks">
            <Text variant="subheading">{t('review.byDeck')}</Text>
            {decksToReview.map(({ deck, counts: deckCounts }) => (
              <Pressable
                key={deck.id}
                accessibilityRole="button"
                accessibilityLabel={deck.name}
                onPress={() =>
                  router.push({
                    pathname: '/study',
                    params: { deckId: deck.id, mode: resolveMode(mode, deck.cardCount) },
                  })
                }
                style={({ pressed }) => [styles.deckRow, pressed && styles.pressed]}
                testID={`review-deck-${deck.id}`}
              >
                <Text variant="body" numberOfLines={1} style={styles.grow}>
                  {deck.name}
                </Text>
                {deckCounts.new > 0 && (
                  <Text variant="caption" color="brand" testID={`review-deck-${deck.id}-new`}>
                    {t('review.newShort', { count: deckCounts.new })}
                  </Text>
                )}
                {deckCounts.due > 0 && (
                  <View style={styles.dueBadge} testID={`review-deck-${deck.id}-due`}>
                    <Text variant="label" color="onDanger">
                      {deckCounts.due}
                    </Text>
                  </View>
                )}
                <Icon name="chevron-forward" size="sm" color="muted" />
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  content: { gap: theme.spacing.lg },
  card: { alignItems: 'center', gap: theme.spacing.xs, paddingVertical: theme.spacing.xl },
  breakdown: { flexDirection: 'row', gap: theme.spacing.xxl, marginTop: theme.spacing.md },
  stat: { alignItems: 'center' },
  decks: { gap: theme.spacing.sm },
  deckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  pressed: { backgroundColor: theme.colors.surfaceAlt },
  grow: { flex: 1 },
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
