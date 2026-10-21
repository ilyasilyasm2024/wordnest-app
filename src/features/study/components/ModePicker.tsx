import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon, Text } from '@/components';
import type { StudyMode } from '@/db/schema';
import { makeStyles } from '@/theme';

import { modeAvailability, STUDY_MODES } from '../modes';

type Props = {
  value: StudyMode;
  onChange: (mode: StudyMode) => void;
  /** Cards in the study scope (some modes need several). */
  cardCount: number;
};

export function ModePicker({ value, onChange, cardCount }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();

  return (
    <View style={styles.container}>
      <Text variant="label" color="secondary">
        {t('modes.title')}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {STUDY_MODES.map((info) => {
          const availability = modeAvailability(info, cardCount);
          const selected = value === info.mode && availability.enabled;
          const reason = availability.enabled
            ? t(`modes.${info.mode}.description`)
            : availability.reason === 'comingSoon'
              ? t('modes.comingSoon')
              : t('modes.needsCards', { count: availability.minCards });
          return (
            <Pressable
              key={info.mode}
              testID={`mode-option-${info.mode}`}
              accessibilityRole="radio"
              accessibilityLabel={t(`modes.${info.mode}.title`)}
              accessibilityHint={reason}
              accessibilityState={{ selected, disabled: !availability.enabled }}
              disabled={!availability.enabled}
              onPress={() => onChange(info.mode)}
              style={[
                styles.option,
                selected && styles.selected,
                !availability.enabled && styles.disabled,
              ]}
            >
              <Icon name={info.icon} color={selected ? 'onPrimary' : 'brand'} />
              <Text variant="label" color={selected ? 'onPrimary' : 'primary'} numberOfLines={1}>
                {t(`modes.${info.mode}.title`)}
              </Text>
              <Text
                variant="caption"
                color={selected ? 'onPrimary' : 'muted'}
                numberOfLines={2}
                testID={`mode-option-${info.mode}-reason`}
              >
                {reason}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { gap: theme.spacing.xs },
  row: { gap: theme.spacing.sm, paddingVertical: theme.spacing.xs },
  option: {
    width: 128,
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  selected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  disabled: { opacity: 0.5 },
}));
