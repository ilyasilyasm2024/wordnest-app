import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { Button, EmptyState, IconButton, Screen, Snackbar, Text } from '@/components';
import { useScopeCards } from '@/features/cards/hooks';
import { SessionSummary } from '@/features/study/components/SessionSummary';
import { useStudySession } from '@/features/study/hooks';
import { ModeView, resolveMode } from '@/features/study/modes';
import { MATCH_BOARD_MAX } from '@/features/study/modes/match';
import { MatchMode } from '@/features/study/modes/MatchMode';
import { DailyGoalCard } from '@/features/streak/components/DailyGoalCard';
import { useGoalCelebration } from '@/features/streak/hooks';
import { useGoBack } from '@/lib/navigation';
import { formatInterval } from '@/features/study/scheduler';
import { now } from '@/lib/time';
import { makeStyles } from '@/theme';

/**
 * A study session. `?deckId=…` studies one deck (all decks without it); `?mode=…` picks the
 * study mode (falls back to flashcards when unknown or unavailable); `?tagId=…` keeps only cards
 * with that tag.
 */
export default function StudyScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const params = useLocalSearchParams<{
    deckId?: string;
    mode?: string;
    tagId?: string;
    practice?: string;
    only?: string;
    level?: string;
    all?: string;
  }>();
  const level = ['1', '2', '3'].includes(params.level ?? '')
    ? (Number(params.level) as 1 | 2 | 3)
    : undefined;
  const practice = params.practice === '1' || level !== undefined;
  const router = useRouter();
  const deckId = params.deckId;
  const goBack = useGoBack(deckId ? `/deck/${deckId}` : '/');
  const pool = useScopeCards(deckId);
  const mode = resolveMode(params.mode, pool.length);
  const only = params.only === 'due' || params.only === 'new' ? params.only : undefined;
  const study = useStudySession({ deckId, tagId: params.tagId, only }, mode, {
    practice,
    level,
    all: params.all === '1',
  });
  const celebration = useGoalCelebration();

  const celebrate = celebration.streak !== null && (
    <Snackbar
      message={t('streak.celebrate', { count: celebration.streak })}
      onHide={celebration.dismiss}
      testID="goal-reached"
    />
  );

  const openWordMenu = () => {
    const term = study.card?.term ?? '';
    const { value, unit } = formatInterval(study.masteredInDays * 86_400_000);
    const confirm = () =>
      Alert.alert(
        t('study.masterTitle', { term }),
        t('study.masterMessage', { interval: t(`study.units.${unit}`, { value }) }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('study.masterConfirm'), onPress: study.masterCurrent },
        ],
      );
    Alert.alert(term, undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('study.markMastered'), onPress: confirm },
    ]);
  };

  const header = (
    <View style={styles.headerBlock}>
      <View style={styles.header}>
        <IconButton
          icon="close"
          accessibilityLabel={t('study.close')}
          onPress={goBack}
          testID="study-close"
        />
        {practice && (
          <Text variant="label" color="warning" testID="practice-badge">
            {level
              ? t('study.levelBadge', { level: t(`difficulty.${level}`) })
              : t('study.practiceBadge')}
          </Text>
        )}
        {!study.finished && (
          <View style={styles.counts}>
            {mode !== 'match' && study.card && (
              <IconButton
                icon="ellipsis-vertical"
                size="sm"
                color="muted"
                accessibilityLabel={t('study.more')}
                onPress={openWordMenu}
                testID="study-more"
              />
            )}
            <Text variant="label" color="brand" testID="remaining-new">
              {t('study.remainingNew', { count: study.remaining.new })}
            </Text>
            <Text variant="label" color="secondary" testID="remaining-review">
              {t('study.remainingReview', { count: study.remaining.review })}
            </Text>
          </View>
        )}
      </View>
      {!study.finished && !study.empty && (
        <View
          style={styles.progressTrack}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(study.progress * 100) }}
          testID="study-progress"
        >
          <View style={[styles.progressFill, { flex: study.progress }]} />
          <View style={{ flex: 1 - study.progress }} />
        </View>
      )}
    </View>
  );

  if (study.empty) {
    return (
      <Screen edges={['top', 'bottom']} testID="screen-study">
        {header}
        <EmptyState
          icon="checkmark-done-outline"
          title={t('study.nothingTitle')}
          message={t('study.nothingMessage')}
          actionLabel={t('study.done')}
          onAction={goBack}
          testID="study-nothing"
        >
          {!practice && (
            <Button
              label={t('study.practice')}
              icon="refresh-outline"
              variant="secondary"
              onPress={() =>
                router.replace({
                  pathname: '/study',
                  params: {
                    ...(deckId ? { deckId } : {}),
                    ...(params.tagId ? { tagId: params.tagId } : {}),
                    mode,
                    practice: '1',
                  },
                })
              }
              testID="study-practice"
            />
          )}
        </EmptyState>
      </Screen>
    );
  }

  if (study.finished || !study.item || !study.card || !study.deck || !study.intervals) {
    return (
      <Screen edges={['top', 'bottom']} testID="screen-study">
        {header}
        <DailyGoalCard progress={celebration.progress} />
        <SessionSummary
          summary={study.summary()}
          missed={study.missedWords()}
          now={now()}
          onDone={goBack}
          forgottenCount={study.forgottenCount}
          onRetry={study.retryForgotten}
          round={study.round}
        />
        {celebrate}
      </Screen>
    );
  }

  return (
    <Screen edges={['top', 'bottom']} testID="screen-study">
      {header}
      <View style={styles.mode} testID={`study-mode-${mode}`}>
        {mode === 'match' ? (
          <MatchMode
            key={study.answers}
            batch={study.upcoming(MATCH_BOARD_MAX)}
            pool={pool}
            onComplete={study.answerBatch}
          />
        ) : (
          <ModeView
            mode={mode}
            key={`${study.item.progressId}-${study.answers}`}
            card={study.card}
            direction={study.item.direction}
            sourceLang={study.deck.sourceLang}
            targetLang={study.deck.targetLang}
            pool={pool}
            intervals={study.intervals}
            hideIntervals={practice}
            onRate={study.answer}
          />
        )}
      </View>
      {celebrate}
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  headerBlock: { gap: theme.spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressTrack: {
    flexDirection: 'row',
    height: theme.spacing.xs,
    borderRadius: theme.radii.full,
    overflow: 'hidden',
    backgroundColor: theme.colors.surfaceAlt,
  },
  progressFill: { backgroundColor: theme.colors.primary },
  counts: { flexDirection: 'row', gap: theme.spacing.md },
  mode: { flex: 1, gap: theme.spacing.md },
}));
