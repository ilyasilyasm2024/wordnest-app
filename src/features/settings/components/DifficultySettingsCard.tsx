import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, CollapsibleCard, Divider, Stepper, Text } from '@/components';
import { DifficultyBadge } from '@/features/study/components/DifficultyBadge';
import {
  DEFAULT_DIFFICULTY_SETTINGS,
  DIFFICULTY_LEVELS,
  DIFFICULTY_LIMITS,
  type DifficultyBadge as Badge,
  type DifficultySettings,
} from '@/features/study/difficulty';
import { makeStyles } from '@/theme';

import { useSetting } from '../hooks';

/**
 * Edits the difficulty badges. Each threshold is bounded by its neighbours (Medium < Difficult <
 * Very difficult), so the settings are always valid.
 */
export function DifficultySettingsCard() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { value: settings, set } = useSetting('difficulty');

  const updateBadge = (index: number, patch: Partial<Badge>) => {
    const badges = settings.badges.map((badge, i) =>
      i === index ? { ...badge, ...patch } : badge,
    ) as unknown as DifficultySettings['badges'];
    set({ ...settings, badges });
  };

  const summary = undefined;
  return (
    <CollapsibleCard
      section="difficulty"
      title={t('settings.difficultyTitle')}
      icon="flame-outline"
      summary={summary}
      testID="difficulty-settings"
    >
      <Text variant="caption" color="secondary">
        {t('settings.difficultyDescription')}
      </Text>
      {DIFFICULTY_LEVELS.map((level, index) => {
        const badge = settings.badges[index];
        const previous = settings.badges[index - 1];
        const next = settings.badges[index + 1];
        return (
          <View key={level} style={styles.badge}>
            <Divider />
            <DifficultyBadge level={level} />
            <Stepper
              label={t('settings.badgeMistakes')}
              value={badge.mistakes}
              min={previous ? previous.mistakes + 1 : 1}
              max={next ? next.mistakes - 1 : DIFFICULTY_LIMITS.maxMistakes}
              onChange={(mistakes) => updateBadge(index, { mistakes })}
              testID={`difficulty-${level}-mistakes`}
            />
            <Stepper
              label={t('settings.badgeMaxDays')}
              value={badge.maxDays}
              min={1}
              max={DIFFICULTY_LIMITS.maxDays}
              onChange={(maxDays) => updateBadge(index, { maxDays })}
              testID={`difficulty-${level}-days`}
            />
          </View>
        );
      })}
      <Divider />
      <Stepper
        label={t('settings.exitStreak')}
        value={settings.exitStreak}
        min={1}
        max={DIFFICULTY_LIMITS.maxStreak}
        onChange={(exitStreak) => set({ ...settings, exitStreak })}
        testID="difficulty-exit-streak"
      />
      <Button
        label={t('settings.resetDefaults')}
        variant="ghost"
        onPress={() => set(DEFAULT_DIFFICULTY_SETTINGS)}
        testID="difficulty-reset"
      />
    </CollapsibleCard>
  );
}

const useStyles = makeStyles((theme) => ({
  badge: { gap: theme.spacing.xs },
}));
