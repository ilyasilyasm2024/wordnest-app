import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Chip, CollapsibleCard, Stepper, Text } from '@/components';
import {
  DEFAULT_LEITNER_DAYS,
  effectiveLeitnerUnit,
  LEITNER_BOXES,
  LEITNER_MAX_DAYS,
  LEITNER_UNITS,
} from '@/features/study/scheduler/leitner';
import { leitnerTestUnitsEnabled } from '@/features/study/leitnerUnits';
import { makeStyles } from '@/theme';

import { useSetting } from '../hooks';

/**
 * Settings → Memorization method: SM-2 (adapts to every answer) or Leitner boxes, where each of
 * the 7 boxes has its own review interval. Each box must wait longer than the one before.
 */
export function MemorizationCard() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { value, set } = useSetting('memorization');
  const days = value.leitnerDays;
  const testUnits = leitnerTestUnitsEnabled();
  const unit = effectiveLeitnerUnit(value.leitnerUnit, testUnits);

  const setBox = (index: number, next: number) =>
    set({ ...value, leitnerDays: days.map((d, i) => (i === index ? next : d)) });

  const summary =
    value.method === 'sm2'
      ? t('memorization.sm2')
      : t(`memorization.leitnerSummary_${unit}`, { days: days.join(' · ') });

  return (
    <CollapsibleCard
      section="memorization"
      title={t('memorization.title')}
      icon="layers-outline"
      summary={summary}
      testID="memorization-settings"
    >
      <View style={styles.row}>
        <Chip
          label={t('memorization.sm2')}
          selected={value.method === 'sm2'}
          onPress={() => set({ ...value, method: 'sm2' })}
          testID="method-sm2"
        />
        <Chip
          label={t('memorization.leitner')}
          selected={value.method === 'leitner'}
          onPress={() => set({ ...value, method: 'leitner' })}
          testID="method-leitner"
        />
      </View>
      <Text variant="caption" color="secondary" testID="method-help">
        {value.method === 'sm2' ? t('memorization.sm2Help') : t('memorization.leitnerHelp')}
      </Text>

      {value.method === 'leitner' && (
        <View style={styles.boxes}>
          {testUnits && (
            <>
              <Text variant="label" color="secondary">
                {t('memorization.unit')}
              </Text>
              <View style={styles.row}>
                {LEITNER_UNITS.map((option) => (
                  <Chip
                    key={option}
                    label={t(`memorization.units.${option}`)}
                    selected={unit === option}
                    onPress={() => set({ ...value, leitnerUnit: option })}
                    testID={`leitner-unit-${option}`}
                  />
                ))}
              </View>
            </>
          )}
          {unit !== 'days' && (
            <Text variant="caption" color="warning" testID="leitner-unit-note">
              {t('memorization.unitNote')}
            </Text>
          )}
          {Array.from({ length: LEITNER_BOXES }, (_, index) => (
            <Stepper
              key={index}
              label={t(`memorization.box_${unit}`, { box: index + 1, count: days[index] })}
              value={days[index]}
              min={index === 0 ? 1 : days[index - 1] + 1}
              max={index === LEITNER_BOXES - 1 ? LEITNER_MAX_DAYS : days[index + 1] - 1}
              onChange={(next) => setBox(index, next)}
              testID={`leitner-box-${index + 1}`}
            />
          ))}
          <Text variant="caption" color="muted">
            {t('memorization.memorizedHint')}
          </Text>
          <Button
            label={t('settings.resetDefaults')}
            variant="ghost"
            size="sm"
            onPress={() => set({ ...value, leitnerDays: [...DEFAULT_LEITNER_DAYS] })}
            testID="leitner-reset"
          />
        </View>
      )}
    </CollapsibleCard>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  boxes: { gap: theme.spacing.xs },
}));
