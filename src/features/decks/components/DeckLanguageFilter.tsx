import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { Chip } from '@/components';
import { makeStyles } from '@/theme';

import type { LanguagePair } from '../languagePairs';

type Props = {
  pairs: LanguagePair[];
  /** Selected pair key, or `null` for All. */
  value: string | null;
  onChange: (key: string | null) => void;
};

/** "All" plus one chip per language pair the user learns (source → target). */
export function DeckLanguageFilter({ pairs, value, onChange }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityLabel={t('decks.filterLabel')}
      testID="deck-language-filter"
    >
      <Chip
        label={t('decks.filterAll')}
        selected={value === null}
        onPress={() => onChange(null)}
        testID="deck-filter-all"
      />
      {pairs.map((pair) => (
        <Chip
          key={pair.key}
          label={t('decks.languagePair', {
            source: t(`languages.${pair.sourceLang}`, { defaultValue: pair.sourceLang }),
            target: t(`languages.${pair.targetLang}`, { defaultValue: pair.targetLang }),
          })}
          selected={value === pair.key}
          onPress={() => onChange(pair.key)}
          testID={`deck-filter-${pair.sourceLang}-${pair.targetLang}`}
        />
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { gap: theme.spacing.xs },
}));
