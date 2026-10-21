import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { Chip } from '@/components';
import { DECK_LANGUAGES } from '@/lib/languages';
import { makeStyles } from '@/theme';

type Props = {
  value: string;
  onChange: (code: string) => void;
  /** Prefix for chip testIDs, e.g. 'source-lang' → 'source-lang-en'. */
  testIDPrefix: string;
};

export function LanguagePicker({ value, onChange, testIDPrefix }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {DECK_LANGUAGES.map((code) => (
        <Chip
          key={code}
          label={t(`languages.${code}`)}
          selected={value === code}
          onPress={() => onChange(code)}
          testID={`${testIDPrefix}-${code}`}
        />
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { gap: theme.spacing.sm, paddingVertical: theme.spacing.xs },
}));
