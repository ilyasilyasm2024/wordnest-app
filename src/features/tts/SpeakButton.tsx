import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { IconButton } from '@/components';
import { useSetting } from '@/features/settings/hooks';
import { SPEECH_RATES } from '@/lib/speechLanguage';

import { hasVoiceFor, speak } from './speak';

type Props = {
  text: string;
  /** Deck language code of `text`. */
  language: string;
  size?: 'sm' | 'md' | 'lg';
  testID?: string;
};

/** Speaker icon that reads `text` aloud; explains when the device has no voice for the language. */
export function SpeakButton({ text, language, size = 'md', testID }: Props) {
  const { t } = useTranslation();
  const { value: rate } = useSetting('ttsRate');

  const explainNoVoice = () =>
    Alert.alert(
      t('tts.noVoiceTitle'),
      t('tts.noVoiceMessage', { language: t(`languages.${language}`, { defaultValue: language }) }),
    );

  const onPress = async () => {
    if (!(await hasVoiceFor(language))) {
      explainNoVoice();
      return;
    }
    speak(text, language, { rate: SPEECH_RATES[rate], onError: explainNoVoice });
  };

  return (
    <IconButton
      icon="volume-high-outline"
      accessibilityLabel={t('tts.speak')}
      onPress={onPress}
      disabled={!text.trim()}
      size={size}
      testID={testID}
    />
  );
}
