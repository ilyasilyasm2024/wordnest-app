import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, View } from 'react-native';

import { Button, Card, Chip, Icon, Screen, Stepper, Text, type IconName } from '@/components';
import { notifyChanged, useDb } from '@/db';
import { completeOnboarding, skipOnboarding } from '@/features/onboarding/repository';
import { LanguageSettings } from '@/features/settings/components/LanguageSettings';
import { useSetting } from '@/features/settings/hooks';
import { DAILY_GOAL_RANGE } from '@/features/settings/repository';
import { attachStarterImages } from '@/features/starter/attachImages';
import { StarterLanguagePicker } from '@/features/starter/components/StarterLanguagePicker';
import {
  defaultTarget,
  STARTER_DECKS,
  starterPreview,
  starterTitle,
  type StarterLanguage,
} from '@/features/starter/decks';
import { now } from '@/lib/time';
import { makeStyles } from '@/theme';

const PAGES = 4;
const HOW_IT_WORKS: { icon: IconName; key: string }[] = [
  { icon: 'albums-outline', key: 'onboarding.how1' },
  { icon: 'trending-up-outline', key: 'onboarding.how2' },
  { icon: 'flame-outline', key: 'onboarding.how3' },
];

/** First-launch introduction (also replayable from Settings with `?replay=1`). */
export default function OnboardingScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const styles = useStyles();
  const db = useDb();
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  const savedGoal = useSetting('dailyGoal').value;
  const [page, setPage] = useState(0);
  const [goal, setGoal] = useState(savedGoal);
  const [source, setSource] = useState<StarterLanguage>('en');
  const [target, setTarget] = useState<StarterLanguage>(defaultTarget('en', i18n.language));
  const [addStarter, setAddStarter] = useState(!replay);
  const starter = STARTER_DECKS[0];

  const leave = (deckId?: string) => {
    notifyChanged('settings', 'decks', 'cards', 'card_progress', 'tags', 'card_tags');
    if (deckId) {
      // Decks stays underneath, so the deck screen has a way back home (no dead end).
      router.replace('/');
      router.push(`/deck/${deckId}`);
    } else if (replay && router.canGoBack()) router.back();
    else router.replace('/');
  };
  const skip = () => {
    skipOnboarding(db, now());
    leave();
  };
  const finish = () => {
    const deck = completeOnboarding(
      db,
      {
        dailyGoal: goal,
        starter: addStarter ? { source, target } : null,
        uiLanguage: i18n.language,
      },
      now(),
    );
    if (deck) {
      void attachStarterImages(db, deck.id, starter, source, target)
        .then((attached) => attached > 0 && notifyChanged('cards'))
        .catch(() => undefined);
    }
    leave(deck?.id);
  };

  return (
    <Screen edges={['top', 'bottom']} testID="screen-onboarding">
      <View style={styles.top}>
        <View style={styles.dots}>
          {Array.from({ length: PAGES }, (_, index) => (
            <View key={index} style={index === page ? styles.dotActive : styles.dot} />
          ))}
        </View>
        {/* Skip on every page, the last one too: nothing to finish first. */}
        <Button
          label={t('onboarding.skip')}
          variant="ghost"
          onPress={skip}
          testID="onboarding-skip"
        />
      </View>

      <View style={styles.body} testID={`onboarding-page-${page}`}>
        {page === 0 && (
          <View style={styles.center}>
            <Image
              source={require('../../assets/images/icon.png')}
              style={styles.logo}
              accessibilityIgnoresInvertColors
            />
            <Text variant="heading" align="center">
              {t('onboarding.welcomeTitle')}
            </Text>
            <Text color="secondary" align="center">
              {t('onboarding.welcomeText')}
            </Text>
            <LanguageSettings />
          </View>
        )}

        {page === 1 && (
          <View style={styles.list}>
            <Text variant="heading">{t('onboarding.howTitle')}</Text>
            {HOW_IT_WORKS.map((item) => (
              <View key={item.key} style={styles.row}>
                <Icon name={item.icon} size="lg" color="brand" />
                <Text style={styles.grow}>{t(item.key)}</Text>
              </View>
            ))}
          </View>
        )}

        {page === 2 && (
          <View style={styles.list}>
            <Text variant="heading">{t('onboarding.setupTitle')}</Text>
            <StarterLanguagePicker
              source={source}
              target={target}
              onChange={(nextSource, nextTarget) => {
                setSource(nextSource);
                setTarget(nextTarget);
              }}
              sourceTestID={(code) => `onboarding-source-${code}`}
              targetTestID={(code) => `onboarding-target-${code}`}
            />
            <Stepper
              label={t('settings.dailyGoal')}
              value={goal}
              {...DAILY_GOAL_RANGE}
              onChange={setGoal}
              testID="onboarding-goal"
            />
            <Text variant="caption" color="secondary">
              {t('onboarding.goalHint')}
            </Text>
          </View>
        )}

        {page === 3 && (
          <View style={styles.list}>
            <Text variant="heading">{t('onboarding.starterTitle')}</Text>
            <Card>
              <Text variant="subheading">{starterTitle(starter, source, i18n.language)}</Text>
              <Text variant="bodySmall" color="secondary">
                {t(source === 'en' ? 'starter.descriptionOfficial' : 'starter.descriptionWords')}
              </Text>
              <Text variant="caption" color="muted" numberOfLines={2}>
                {starterPreview(starter, source, target)}
              </Text>
              <View style={styles.chips}>
                <Chip
                  label={t('onboarding.addStarter')}
                  selected={addStarter}
                  onPress={() => setAddStarter(true)}
                  testID="onboarding-starter-yes"
                />
                <Chip
                  label={t('onboarding.noStarter')}
                  selected={!addStarter}
                  onPress={() => setAddStarter(false)}
                  testID="onboarding-starter-no"
                />
              </View>
            </Card>
          </View>
        )}
      </View>

      <View style={styles.nav}>
        {page > 0 && (
          <Button
            label={t('onboarding.back')}
            variant="secondary"
            onPress={() => setPage(page - 1)}
            testID="onboarding-back"
          />
        )}
        <View style={styles.grow}>
          {page < PAGES - 1 ? (
            <Button
              label={t('onboarding.next')}
              onPress={() => setPage(page + 1)}
              fullWidth
              testID="onboarding-next"
            />
          ) : (
            <Button
              label={t('onboarding.start')}
              icon="rocket-outline"
              onPress={finish}
              fullWidth
              testID="onboarding-finish"
            />
          )}
        </View>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dots: { flexDirection: 'row', gap: theme.spacing.xs, paddingVertical: theme.spacing.md },
  dot: {
    width: theme.spacing.sm,
    height: theme.spacing.sm,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.border,
  },
  dotActive: {
    width: theme.spacing.xl,
    height: theme.spacing.sm,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary,
  },
  body: { flex: 1, justifyContent: 'center' },
  center: { alignItems: 'center', gap: theme.spacing.md },
  logo: {
    width: theme.iconSizes.xl * 2,
    height: theme.iconSizes.xl * 2,
    borderRadius: theme.radii.lg,
  },
  list: { gap: theme.spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  grow: { flex: 1 },
  nav: { flexDirection: 'row', gap: theme.spacing.sm },
}));
