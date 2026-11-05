import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Chip, Text } from '@/components';
import { makeStyles } from '@/theme';

import {
  defaultTarget,
  STARTER_LANGUAGES,
  translationLanguages,
  type StarterLanguage,
} from '../decks';

type Props = {
  source: StarterLanguage;
  target: StarterLanguage;
  onChange: (source: StarterLanguage, target: StarterLanguage) => void;
  /** testID of each "I learn" / "Translations in" chip. */
  sourceTestID: (code: StarterLanguage) => string;
  targetTestID: (code: StarterLanguage) => string;
};

/** "I learn" (English, French, German, Arabic) and "Translations in" (the three others). */
export function StarterLanguagePicker({
  source,
  target,
  onChange,
  sourceTestID,
  targetTestID,
}: Props) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const pickSource = (next: StarterLanguage) =>
    onChange(next, next === target ? defaultTarget(next, i18n.language) : target);
  return (
    <View style={styles.box}>
      <Text variant="label" color="secondary">
        {t('starter.learn')}
      </Text>
      <View style={styles.row}>
        {STARTER_LANGUAGES.map((code) => (
          <Chip
            key={code}
            label={t(`languages.${code}`)}
            selected={source === code}
            onPress={() => pickSource(code)}
            testID={sourceTestID(code)}
          />
        ))}
      </View>
      <Text variant="label" color="secondary">
        {t('starter.translateInto')}
      </Text>
      <View style={styles.row}>
        {translationLanguages(source).map((code) => (
          <Chip
            key={code}
            label={t(`languages.${code}`)}
            selected={target === code}
            onPress={() => onChange(source, code)}
            testID={targetTestID(code)}
          />
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  box: { gap: theme.spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
}));
