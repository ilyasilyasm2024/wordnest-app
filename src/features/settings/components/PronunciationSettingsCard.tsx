import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Chip, CollapsibleCard, Text } from '@/components';
import { SPEECH_RATES, type SpeechRate } from '@/lib/speechLanguage';
import { makeStyles } from '@/theme';

import { useSetting } from '../hooks';

export function PronunciationSettingsCard() {
  const { t } = useTranslation();
  const styles = useStyles();
  const rate = useSetting('ttsRate');
  const autoPlay = useSetting('ttsAutoPlay');

  const summary = t(`settings.ttsRates.${rate.value}`);
  return (
    <CollapsibleCard
      section="pronunciation"
      title={t('settings.ttsTitle')}
      icon="volume-high-outline"
      summary={summary}
      testID="tts-settings"
    >
      <Text variant="label" color="secondary">
        {t('settings.ttsRate')}
      </Text>
      <View style={styles.row}>
        {(Object.keys(SPEECH_RATES) as SpeechRate[]).map((option) => (
          <Chip
            key={option}
            label={t(`settings.ttsRates.${option}`)}
            selected={rate.value === option}
            onPress={() => rate.set(option)}
            testID={`tts-rate-${option}`}
          />
        ))}
      </View>
      <Text variant="label" color="secondary">
        {t('settings.ttsAutoPlay')}
      </Text>
      <View style={styles.row}>
        <Chip
          label={t('settings.on')}
          selected={autoPlay.value}
          onPress={() => autoPlay.set(true)}
          testID="tts-autoplay-on"
        />
        <Chip
          label={t('settings.off')}
          selected={!autoPlay.value}
          onPress={() => autoPlay.set(false)}
          testID="tts-autoplay-off"
        />
      </View>
    </CollapsibleCard>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
}));
