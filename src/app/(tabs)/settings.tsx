import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Chip, CollapsibleCard, Screen, Text } from '@/components';
import { getSchemaVersion, useDb } from '@/db';
import { AccountCard } from '@/features/account/components/AccountCard';
import { AiSettingsCard } from '@/features/ai/components/AiSettingsCard';
import { ReminderSettingsCard } from '@/features/reminders/components/ReminderSettingsCard';
import { WordNotificationsCard } from '@/features/reminders/components/WordNotificationsCard';
import { AboutCard } from '@/features/settings/components/AboutCard';
import { DifficultySettingsCard } from '@/features/settings/components/DifficultySettingsCard';
import { LanguageSettings } from '@/features/settings/components/LanguageSettings';
import { MemorizationCard } from '@/features/settings/components/MemorizationCard';
import { PronunciationSettingsCard } from '@/features/settings/components/PronunciationSettingsCard';
import { useSetting } from '@/features/settings/hooks';
import { StudySettingsCard } from '@/features/settings/components/StudySettingsCard';
import { makeStyles, useThemePreference, type ThemePreference } from '@/theme';

const THEME_OPTIONS: { value: ThemePreference; labelKey: string }[] = [
  { value: 'system', labelKey: 'settings.themeSystem' },
  { value: 'light', labelKey: 'settings.themeLight' },
  { value: 'dark', labelKey: 'settings.themeDark' },
];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { open } = useLocalSearchParams<{ open?: string }>();
  const styles = useStyles();
  const { preference, setPreference } = useThemePreference();
  const db = useDb();
  const language = useSetting('language').value;
  const themeLabel = t(THEME_OPTIONS.find((option) => option.value === preference)?.labelKey ?? '');

  return (
    <Screen title={t('settings.title')} scroll testID="screen-settings">
      <CollapsibleCard
        section="appearance"
        title={t('settings.appearance')}
        icon="color-palette-outline"
        summary={t('settings.themeSummary', {
          theme: themeLabel,
          language: t(`settings.languages.${language}`),
        })}
      >
        <Text variant="label" color="secondary">
          {t('settings.theme')}
        </Text>
        <View style={styles.options}>
          {THEME_OPTIONS.map(({ value, labelKey }) => (
            <Chip
              key={value}
              label={t(labelKey)}
              selected={preference === value}
              onPress={() => setPreference(value)}
              testID={`theme-option-${value}`}
            />
          ))}
        </View>
        <LanguageSettings />
      </CollapsibleCard>

      <AccountCard />

      <AiSettingsCard key={open ?? 'closed'} defaultOpen={open === 'ai'} />

      <StudySettingsCard />

      <MemorizationCard />

      <ReminderSettingsCard />

      <WordNotificationsCard />

      <CollapsibleCard section="tools" title={t('settings.tools')} icon="pricetags-outline">
        <Button
          label={t('tags.manage')}
          icon="pricetags-outline"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/tags')}
          testID="open-tags"
        />
        <Button
          label={t('onboarding.replay')}
          icon="play-circle-outline"
          variant="secondary"
          fullWidth
          onPress={() => router.push({ pathname: '/onboarding', params: { replay: '1' } })}
          testID="replay-onboarding"
        />
      </CollapsibleCard>

      <PronunciationSettingsCard />

      <DifficultySettingsCard />

      <AboutCard />

      {__DEV__ && (
        <CollapsibleCard
          section="developer"
          title={t('settings.developer')}
          icon="construct-outline"
        >
          <Text variant="caption" color="muted" testID="db-status">
            {t('settings.dbStatus', { version: getSchemaVersion(db) })}
          </Text>
          <Button
            label={t('settings.themePreview')}
            icon="color-palette-outline"
            variant="secondary"
            onPress={() => router.push('/theme-preview')}
            testID="open-theme-preview"
          />
        </CollapsibleCard>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
}));
