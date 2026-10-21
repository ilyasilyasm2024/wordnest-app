import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { Alert, Image, Linking, Platform, View } from 'react-native';

import { Button, CollapsibleCard, Text } from '@/components';
import {
  feedbackMailto,
  PLAY_STORE_APP_URL,
  PLAY_STORE_URL,
  PRIVACY_POLICY_URL,
  SUPPORT_EMAIL,
} from '@/lib/links';
import { makeStyles } from '@/theme';

export const APP_NAME = 'WordNest';

export function AboutCard() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const summary = `${APP_NAME} ${version}`;

  const sendFeedback = () => {
    const url = feedbackMailto({
      subject: t('settings.feedbackSubject'),
      intro: t('settings.feedbackIntro'),
      version,
      platform: Platform.OS,
      osVersion: String(Platform.Version),
      language: i18n.language,
    });
    // No mail app: show the address so the user can write from anywhere.
    Linking.openURL(url).catch(() =>
      Alert.alert(
        t('settings.feedbackNoMailTitle'),
        t('settings.feedbackNoMail', { email: SUPPORT_EMAIL }),
      ),
    );
  };
  const rate = () => {
    Linking.openURL(Platform.OS === 'android' ? PLAY_STORE_APP_URL : PLAY_STORE_URL).catch(() =>
      Linking.openURL(PLAY_STORE_URL).catch(() => {}),
    );
  };
  return (
    <CollapsibleCard
      section="about"
      title={t('settings.about')}
      icon="information-circle-outline"
      summary={summary}
      testID="about"
    >
      <View style={styles.row}>
        <Image
          source={require('../../../../assets/images/icon.png')}
          style={styles.logo}
          accessibilityIgnoresInvertColors
          testID="about-logo"
        />
        <View style={styles.text}>
          <Text variant="heading" testID="about-name">
            {APP_NAME}
          </Text>
          <Text variant="bodySmall" color="secondary">
            {t('settings.tagline')}
          </Text>
          <Text variant="caption" color="muted" testID="about-version">
            {t('settings.version', { version })}
          </Text>
        </View>
      </View>
      <Button
        label={t('settings.feedback')}
        icon="mail-outline"
        variant="secondary"
        onPress={sendFeedback}
        fullWidth
        testID="about-feedback"
      />
      <Button
        label={t('settings.rate')}
        icon="star-outline"
        variant="secondary"
        onPress={rate}
        fullWidth
        testID="about-rate"
      />
      <Text variant="caption" color="muted" align="center" testID="about-email">
        {SUPPORT_EMAIL}
      </Text>
      <Button
        label={t('settings.privacyPolicy')}
        icon="shield-checkmark-outline"
        variant="ghost"
        onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => {})}
        testID="about-privacy"
      />
    </CollapsibleCard>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.lg },
  logo: { width: 64, height: 64, borderRadius: theme.radii.lg },
  text: { flex: 1, gap: theme.spacing.xs },
}));
