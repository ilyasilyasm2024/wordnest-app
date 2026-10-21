import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { Chip, Text } from '@/components';
import {
  detectDeviceLanguage,
  LANGUAGE_PREFERENCES,
  languageFor,
  switchLanguage,
  type LanguagePreference,
} from '@/i18n';
import { makeStyles } from '@/theme';

import { useSetting } from '../hooks';

/** UI language chips; switches immediately and warns when the layout direction needs a restart. */
export function LanguageSettings() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const language = useSetting('language');

  const choose = (preference: LanguagePreference) => {
    language.set(preference);
    if (switchLanguage(languageFor(preference, detectDeviceLanguage()))) {
      // i18n.t: already in the new language (t is bound to this render's language).
      Alert.alert(i18n.t('settings.restartTitle'), i18n.t('settings.restartMessage'));
    }
  };

  return (
    <View style={styles.block}>
      <Text variant="label" color="secondary">
        {t('settings.language')}
      </Text>
      <View style={styles.options}>
        {LANGUAGE_PREFERENCES.map((option) => (
          <Chip
            key={option}
            label={t(`settings.languages.${option}`)}
            selected={language.value === option}
            onPress={() => choose(option)}
            testID={`language-option-${option}`}
          />
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  block: { gap: theme.spacing.xs },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
}));
