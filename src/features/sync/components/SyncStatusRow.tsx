import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text } from '@/components';
import { makeStyles } from '@/theme';

import { useSyncStatus } from '../hooks';
import { requestSync } from '../status';

const pad = (n: number) => String(n).padStart(2, '0');

/** "Synced at 14:05" / "Syncing…" / "Sync failed" + Sync now. */
export function SyncStatusRow() {
  const { t } = useTranslation();
  const styles = useStyles();
  const status = useSyncStatus();
  const time = status.lastSyncedAt ? new Date(status.lastSyncedAt) : null;
  const label =
    status.state === 'syncing'
      ? t('sync.syncing')
      : status.state === 'error'
        ? t('sync.failed')
        : time
          ? t('sync.syncedAt', { time: `${pad(time.getHours())}:${pad(time.getMinutes())}` })
          : t('sync.notYet');
  return (
    <View style={styles.block}>
      <View style={styles.row}>
        <Text
          variant="caption"
          color={status.state === 'error' ? 'warning' : 'secondary'}
          style={styles.grow}
          testID="sync-status"
        >
          {label}
        </Text>
        <Button
          label={t('sync.now')}
          icon="sync-outline"
          variant="ghost"
          size="sm"
          onPress={requestSync}
          disabled={status.state === 'syncing' || status.state === 'off'}
          testID="sync-now"
        />
      </View>
      {status.state === 'error' && status.error ? (
        <Text variant="caption" color="muted" testID="sync-error">
          {status.error}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  block: { gap: theme.spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  grow: { flex: 1 },
}));
