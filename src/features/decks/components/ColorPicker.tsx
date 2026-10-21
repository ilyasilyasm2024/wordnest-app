import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components';
import { makeStyles, useTheme } from '@/theme';

type Props = {
  value: string | null | undefined;
  onChange: (value: string) => void;
};

export function ColorPicker({ value, onChange }: Props) {
  const theme = useTheme();
  const styles = useStyles();
  const { t } = useTranslation();

  return (
    <View style={styles.row}>
      {theme.colors.deckColors.map((color, index) => {
        const selected = value === String(index);
        return (
          <Pressable
            key={color}
            testID={`deck-color-${index}`}
            accessibilityRole="radio"
            accessibilityLabel={t('decks.colorOption', { index: index + 1 })}
            accessibilityState={{ selected }}
            onPress={() => onChange(String(index))}
            style={[styles.swatch, { backgroundColor: color }, selected && styles.selected]}
          >
            {selected && (
              <Icon name="checkmark" size="sm" color={{ value: theme.colors.surface }} />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { borderWidth: 3, borderColor: theme.colors.text.primary },
}));
