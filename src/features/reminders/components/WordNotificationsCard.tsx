import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AppState, Platform, View } from 'react-native';

import { Button, Chip, CollapsibleCard, Stepper, Text } from '@/components';
import { useDbQuery, type AppDatabase } from '@/db';
import { useDecks } from '@/features/decks/hooks';
import { useSetting } from '@/features/settings/hooks';
import { makeStyles } from '@/theme';

import {
  configureNotifications,
  ensureNotificationPermission,
  getExactAlarmStatus,
  requestExactAlarms,
  sendTestNotification,
  type ExactAlarmStatus,
} from '../notifications';
import { getWordPool } from '../repository';
import {
  MAX_WORD_NOTIFICATIONS,
  MAX_WORD_NOTIFICATIONS_ANDROID,
  WORD_EVERY_MINUTES,
  wordNotificationContent,
  wordsPerDay,
  type WordNotificationSettings,
} from '../wordPlan';

/** Below this interval, Android's late and grouped delivery is noticeable without exact timing. */
const EXACT_TIMING_FROM_MINUTES = 30;

/** Android "Alarms & reminders" status, checked again each time the user comes back to the app. */
function useExactAlarmStatus(): [ExactAlarmStatus | null, (status: ExactAlarmStatus) => void] {
  const [status, setStatus] = useState<ExactAlarmStatus | null>(null);
  useEffect(() => {
    const check = () =>
      getExactAlarmStatus()
        .then(setStatus)
        .catch(() => setStatus(null));
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, []);
  return [status, setStatus];
}

/**
 * Settings → Word notifications: words from chosen decks and/or favorites pop up every few
 * minutes or hours during the active hours, to keep them in mind.
 */
export function WordNotificationsCard() {
  const { t } = useTranslation();
  const styles = useStyles();
  const setting = useSetting('wordNotifications');
  const value = setting.value;
  const decks = useDecks();
  const query = useCallback(
    (db: AppDatabase) => getWordPool(db, { deckIds: value.deckIds, favorites: value.favorites }),
    [value.deckIds, value.favorites],
  );
  const pool = useDbQuery(['cards', 'decks'], query);
  const favoriteCount = useDbQuery(['cards', 'decks'], countFavorites);

  const update = (patch: Partial<WordNotificationSettings>) => setting.set({ ...value, ...patch });
  const turnOn = async () => {
    await configureNotifications(t('reminders.channel'));
    if (await ensureNotificationPermission()) update({ enabled: true });
    else Alert.alert(t('reminders.deniedTitle'), t('reminders.deniedMessage'));
  };
  const showError = (error: unknown) => {
    console.warn('Word notifications failed', error);
    Alert.alert(t('wordNotif.failed'), String(error).slice(0, 300));
  };
  const sendTest = async () => {
    const word = pool[Math.floor(Math.random() * pool.length)];
    if (!word) return;
    await configureNotifications(t('reminders.channel'));
    await sendTestNotification(wordNotificationContent(word));
    Alert.alert(t('wordNotif.testSentTitle'), t('wordNotif.testSent'));
  };
  const toggleDeck = (id: string) =>
    update({
      deckIds: value.deckIds.includes(id)
        ? value.deckIds.filter((deckId) => deckId !== id)
        : [...value.deckIds, id],
    });
  const [exact, setExact] = useExactAlarmStatus();
  const allowExact = async () => setExact(await requestExactAlarms());
  const cap = Platform.OS === 'android' ? MAX_WORD_NOTIFICATIONS_ANDROID : MAX_WORD_NOTIFICATIONS;
  const perDay = wordsPerDay(value);
  /** Days for every word to come once (then the round starts again). */
  const roundDays = Math.ceil(pool.length / perDay);
  const showExact =
    value.everyMinutes <= EXACT_TIMING_FROM_MINUTES &&
    exact?.granted === false &&
    exact.canAskAgain;
  const intervalLabel = (minutes: number) =>
    minutes < 60
      ? t('wordNotif.minutes', { count: minutes })
      : t('wordNotif.hours', { count: minutes / 60 });

  const summary = value.enabled
    ? t('wordNotif.summaryShort', { every: intervalLabel(value.everyMinutes) })
    : t('settings.off');
  return (
    <CollapsibleCard
      section="word-notifications"
      title={t('wordNotif.title')}
      icon="notifications-outline"
      summary={summary}
      testID="word-notifications"
    >
      <Text variant="caption" color="secondary">
        {t('wordNotif.intro')}
      </Text>
      <View style={styles.row}>
        <Chip
          label={t('settings.on')}
          selected={value.enabled}
          onPress={() => {
            turnOn().catch((error: unknown) => showError(error));
          }}
          testID="word-notif-on"
        />
        <Chip
          label={t('settings.off')}
          selected={!value.enabled}
          onPress={() => update({ enabled: false })}
          testID="word-notif-off"
        />
      </View>

      {value.enabled && (
        <View style={styles.block}>
          <Text variant="label" color="secondary">
            {t('wordNotif.from')}
          </Text>
          <View style={styles.row}>
            <Chip
              label={`⭐ ${t('wordNotif.favorites', { count: favoriteCount })}`}
              selected={value.favorites}
              onPress={() => update({ favorites: !value.favorites })}
              testID="word-notif-favorites"
            />
            {decks.map((deck) => (
              <Chip
                key={deck.id}
                label={deck.name}
                selected={value.deckIds.includes(deck.id)}
                onPress={() => toggleDeck(deck.id)}
                testID={`word-notif-deck-${deck.id}`}
              />
            ))}
          </View>

          <Text variant="label" color="secondary">
            {t('wordNotif.every')}
          </Text>
          <View style={styles.row}>
            {WORD_EVERY_MINUTES.map((minutes) => (
              <Chip
                key={minutes}
                label={intervalLabel(minutes)}
                selected={value.everyMinutes === minutes}
                onPress={() => update({ everyMinutes: minutes })}
                testID={`word-notif-every-${minutes}`}
              />
            ))}
          </View>

          <Stepper
            label={t('wordNotif.from_hour')}
            value={value.startHour}
            min={0}
            max={value.endHour}
            onChange={(startHour) => update({ startHour })}
            testID="word-notif-start"
          />
          <Stepper
            label={t('wordNotif.to_hour')}
            value={value.endHour}
            min={value.startHour}
            max={23}
            onChange={(endHour) => update({ endHour })}
            testID="word-notif-end"
          />

          {pool.length === 0 ? (
            <Text variant="caption" color="warning" testID="word-notif-empty">
              {t('wordNotif.empty')}
            </Text>
          ) : (
            <>
              <Text variant="caption" color="secondary" testID="word-notif-summary">
                {t('wordNotif.summary', {
                  count: perDay,
                  words: t('wordNotif.words', { count: pool.length }),
                  from: `${String(value.startHour).padStart(2, '0')}:00`,
                  to: `${String(value.endHour).padStart(2, '0')}:00`,
                })}
              </Text>
              <Text variant="caption" color="secondary" testID="word-notif-round">
                {t('wordNotif.round', { count: roundDays })}
              </Text>
              {perDay > cap && (
                <Text variant="caption" color="secondary" testID="word-notif-refill">
                  {t('wordNotif.refillAuto', { count: cap })}
                </Text>
              )}
              {showExact && (
                <>
                  <Text variant="caption" color="warning" testID="word-notif-exact-hint">
                    {t('wordNotif.exactHint')}
                  </Text>
                  <Button
                    label={t('wordNotif.exactAllow')}
                    icon="alarm-outline"
                    variant="secondary"
                    size="sm"
                    onPress={() => {
                      allowExact().catch((error: unknown) => showError(error));
                    }}
                    testID="word-notif-exact"
                  />
                </>
              )}
              <Button
                label={t('wordNotif.test')}
                icon="notifications-outline"
                variant="secondary"
                size="sm"
                onPress={() => {
                  sendTest().catch((error: unknown) => showError(error));
                }}
                testID="word-notif-test"
              />
            </>
          )}
        </View>
      )}
    </CollapsibleCard>
  );
}

const countFavorites = (db: AppDatabase) =>
  getWordPool(db, { deckIds: [], favorites: true }).length;

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  block: { gap: theme.spacing.sm },
}));
