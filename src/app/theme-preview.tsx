import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Chip, Divider, Screen, Text, TextField } from '@/components';
import { flattenColors, makeStyles, useTheme, type TextVariant } from '@/theme';

/** Dev-only screen showing every color token, text variant and core component. */
export default function ThemePreviewScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles();
  const [value, setValue] = useState('');

  return (
    <Screen scroll edges={[]} testID="screen-theme-preview">
      <Text variant="heading">{t('themePreview.colors')}</Text>
      <View style={styles.swatches}>
        {flattenColors(theme.colors).map(([token, color]) => (
          <View key={token} style={styles.swatchRow}>
            <View style={[styles.swatch, { backgroundColor: color }]} />
            <View style={styles.swatchLabel}>
              <Text variant="label">{token}</Text>
              <Text variant="caption" color="muted">
                {color}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <Divider />
      <Text variant="heading">{t('themePreview.text')}</Text>
      {(Object.keys(theme.typography) as TextVariant[]).map((variant) => (
        <Text key={variant} variant={variant}>
          {variant}
        </Text>
      ))}

      <Divider />
      <Text variant="heading">{t('themePreview.buttons')}</Text>
      <View style={styles.row}>
        <Button label={t('common.save')} />
        <Button label={t('common.edit')} variant="secondary" />
        <Button label={t('common.cancel')} variant="ghost" />
        <Button label={t('common.delete')} variant="danger" icon="trash-outline" />
        <Button label={t('common.add')} disabled />
        <Button label={t('common.done')} loading />
      </View>
      <View style={styles.row}>
        {(['again', 'hard', 'good', 'easy'] as const).map((rating) => (
          <View
            key={rating}
            style={[styles.ratingPill, { backgroundColor: theme.colors.rating[rating] }]}
          >
            <Text variant="label" style={{ color: theme.colors.onRating[rating] }}>
              {rating}
            </Text>
          </View>
        ))}
      </View>

      <Divider />
      <Text variant="heading">{t('themePreview.inputs')}</Text>
      <TextField
        label={t('themePreview.sampleLabel')}
        placeholder={t('themePreview.samplePlaceholder')}
        value={value}
        onChangeText={setValue}
      />
      <TextField
        label={t('themePreview.sampleLabel')}
        placeholder={t('themePreview.samplePlaceholder')}
        error={t('themePreview.sampleError')}
      />

      <Divider />
      <Text variant="heading">{t('themePreview.chips')}</Text>
      <View style={styles.row}>
        <Chip label={t('themePreview.sampleChip')} onPress={() => {}} />
        <Chip label={t('themePreview.sampleChipSelected')} selected onPress={() => {}} />
      </View>

      <Divider />
      <Text variant="heading">{t('themePreview.cards')}</Text>
      <Card>
        <Text variant="cardTerm">apple</Text>
        <Text color="secondary">{t('themePreview.sampleCard')}</Text>
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  swatches: { gap: theme.spacing.sm },
  swatchRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  swatchLabel: { flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  ratingPill: {
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.md,
  },
}));
