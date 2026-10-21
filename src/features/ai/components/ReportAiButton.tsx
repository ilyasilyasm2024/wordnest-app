import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { Alert, Linking } from 'react-native';

import { IconButton } from '@/components';
import { getSupabase } from '@/features/account/client';

import { aiReportMailto, sendAiReport, type AiReport, type AiReportReason } from '../report';

type Props = {
  action: string;
  input: string;
  output: string;
  /** Called once reported (e.g. to hide the reported text). */
  onReported: () => void;
  testID?: string;
};

/** 🚩 Flags AI-generated content as offensive or wrong (Google Play AI content policy). */
export function ReportAiButton({ action, input, output, onReported, testID }: Props) {
  const { t } = useTranslation();

  const report = async (reason: AiReportReason) => {
    const content: AiReport = {
      reason,
      action,
      input,
      output,
      appVersion: Constants.expoConfig?.version ?? '',
    };
    onReported();
    if (await sendAiReport(getSupabase(), content)) {
      Alert.alert(t('ai.reportThanksTitle'), t('ai.reportThanks'));
    } else {
      Linking.openURL(aiReportMailto(content)).catch(() =>
        Alert.alert(t('ai.reportThanksTitle'), t('ai.reportThanks')),
      );
    }
  };

  return (
    <IconButton
      icon="flag-outline"
      size="sm"
      color="muted"
      accessibilityLabel={t('ai.report')}
      onPress={() =>
        Alert.alert(t('ai.reportTitle'), t('ai.reportMessage'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('ai.reportOffensive'), onPress: () => void report('offensive') },
          { text: t('ai.reportWrong'), onPress: () => void report('wrong') },
        ])
      }
      testID={testID}
    />
  );
}
