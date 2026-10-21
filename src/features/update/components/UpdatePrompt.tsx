import { useTranslation } from 'react-i18next';
import { Linking, Modal, Platform, View } from 'react-native';

import { Button, Card, Icon, Text } from '@/components';
import { PLAY_STORE_APP_URL, PLAY_STORE_URL } from '@/lib/links';
import { makeStyles } from '@/theme';

import { appVersion, useUpdateCheck } from '../hooks';

/** "Update available" (with Later) or "Update required" (can't be closed), linking to the store. */
export function UpdatePrompt() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { status, latest, later } = useUpdateCheck();
  if (status === 'none') return null;
  const required = status === 'required';

  const openStore = () => {
    Linking.openURL(Platform.OS === 'android' ? PLAY_STORE_APP_URL : PLAY_STORE_URL).catch(() =>
      Linking.openURL(PLAY_STORE_URL).catch(() => {}),
    );
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={required ? () => {} : later}
      testID="update-prompt"
    >
      <View style={styles.backdrop}>
        <Card style={styles.card}>
          <Icon name="rocket-outline" size="xl" color="brand" />
          <Text variant="heading" align="center" testID="update-title">
            {required ? t('update.requiredTitle') : t('update.availableTitle')}
          </Text>
          <Text color="secondary" align="center">
            {required
              ? t('update.requiredMessage')
              : t('update.availableMessage', { version: latest })}
          </Text>
          <Text variant="caption" color="muted" align="center">
            {t('update.versions', { current: appVersion(), latest })}
          </Text>
          <Button
            label={t('update.update')}
            icon="download-outline"
            size="lg"
            onPress={openStore}
            fullWidth
            testID="update-now"
          />
          {!required && (
            <Button
              label={t('update.later')}
              variant="ghost"
              onPress={later}
              fullWidth
              testID="update-later"
            />
          )}
        </Card>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((theme) => ({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.overlay,
  },
  card: { alignItems: 'center', gap: theme.spacing.md, padding: theme.spacing.xl },
}));
