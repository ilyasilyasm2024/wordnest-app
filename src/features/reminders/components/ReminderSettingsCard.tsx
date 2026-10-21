import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { Chip, CollapsibleCard, Stepper, Text } from '@/components';
import { useSetting } from '@/features/settings/hooks';
import { makeStyles } from '@/theme';

import { configureNotifications, ensureNotificationPermission } from '../notifications';

const pad = (n: number) => String(n).padStart(2, '0');

/** Daily reminder on/off and time. Turning it on is when notification permission is asked. */
export function ReminderSettingsCard() {
  const { t } = useTranslation();
  const styles = useStyles();
  const enabled = useSetting('reminderEnabled');
  const time = useSetting('reminderTime');

  const turnOn = async () => {
    await configureNotifications(t('reminders.channel'));
    if (await ensureNotificationPermission()) {
      enabled.set(true);
    } else {
      Alert.alert(t('reminders.deniedTitle'), t('reminders.deniedMessage'));
    }
  };

  const summary = enabled.value
    ? `${pad(time.value.hour)}:${pad(time.value.minute)}`
    : t('settings.off');
  return (
    <CollapsibleCard
      section="reminder"
      title={t('reminders.settingsTitle')}
      icon="alarm-outline"
      summary={summary}
      testID="reminder-settings"
    >
      <View style={styles.row}>
        <Chip
          label={t('settings.on')}
          selected={enabled.value}
          onPress={() => {
            turnOn().catch((error: unknown) => {
              console.warn('Reminder failed', error);
              Alert.alert(t('wordNotif.failed'), String(error).slice(0, 300));
            });
          }}
          testID="reminder-on"
        />
        <Chip
          label={t('settings.off')}
          selected={!enabled.value}
          onPress={() => enabled.set(false)}
          testID="reminder-off"
        />
      </View>
      {enabled.value && (
        <>
          <Stepper
            label={t('reminders.hour')}
            value={time.value.hour}
            min={0}
            max={23}
            onChange={(hour) => time.set({ ...time.value, hour })}
            testID="reminder-hour"
          />
          <Stepper
            label={t('reminders.minute')}
            value={time.value.minute}
            min={0}
            max={45}
            step={15}
            onChange={(minute) => time.set({ ...time.value, minute })}
            testID="reminder-minute"
          />
          <Text variant="caption" color="secondary" testID="reminder-summary">
            {t('reminders.summary', { time: `${pad(time.value.hour)}:${pad(time.value.minute)}` })}
          </Text>
        </>
      )}
    </CollapsibleCard>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
}));
