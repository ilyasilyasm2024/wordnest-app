import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { Button, CollapsibleCard, Text, TextField } from '@/components';

import { SyncStatusRow } from '@/features/sync/components/SyncStatusRow';

import type { AuthError } from '../auth';
import { useAuth, useSession } from '../hooks';

/** Settings → Account: optional sign-in with an email code. Hidden in builds without cloud. */
export function AccountCard() {
  const { t } = useTranslation();
  const auth = useAuth();
  const session = useSession(auth);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthError | null>(null);

  if (!auth || session === undefined) return null;
  const summary = session ? (session.user.email ?? '') : t('account.notSignedIn');

  const run = async (action: () => Promise<{ ok: true } | { ok: false; error: AuthError }>) => {
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (!result.ok) setError(result.error);
    return result.ok;
  };

  if (session) {
    const confirmDelete = () =>
      Alert.alert(t('account.deleteTitle'), t('account.deleteMessage'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('account.delete'),
          style: 'destructive',
          onPress: () => {
            run(() => auth.deleteAccount()).catch(() => {});
          },
        },
      ]);
    return (
      <CollapsibleCard
        section="account"
        title={t('account.title')}
        icon="person-circle-outline"
        summary={summary}
        testID="account"
      >
        <Text color="secondary" testID="account-email">
          {t('account.signedInAs', { email: session.user.email ?? '' })}
        </Text>
        <SyncStatusRow />
        <Button
          label={t('account.signOut')}
          icon="log-out-outline"
          variant="secondary"
          onPress={() => {
            auth.signOut().catch(() => {});
          }}
          fullWidth
          testID="account-sign-out"
        />
        <Button
          label={t('account.delete')}
          variant="ghost"
          onPress={confirmDelete}
          testID="account-delete"
        />
        {error && (
          <Text color="danger" testID="account-error">
            {t(`account.errors.${error}`)}
          </Text>
        )}
      </CollapsibleCard>
    );
  }

  return (
    <CollapsibleCard
      section="account"
      title={t('account.title')}
      icon="person-circle-outline"
      summary={summary}
      testID="account"
    >
      <Text variant="caption" color="secondary">
        {t('account.intro')}
      </Text>
      <TextField
        label={t('account.email')}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setCodeSent(false);
        }}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        editable={!busy}
        testID="account-email-input"
      />
      {codeSent && (
        <>
          <Text variant="caption" color="secondary" testID="account-code-sent">
            {t('account.codeSent', { email: email.trim() })}
          </Text>
          <TextField
            label={t('account.code')}
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            editable={!busy}
            testID="account-code-input"
          />
        </>
      )}
      {error && (
        <Text color="danger" testID="account-error">
          {t(`account.errors.${error}`)}
        </Text>
      )}
      {codeSent ? (
        <Button
          label={t('account.signIn')}
          icon="log-in-outline"
          loading={busy}
          onPress={() => {
            run(() => auth.verifyCode(email, code)).then((ok) => ok && setCode(''));
          }}
          fullWidth
          testID="account-verify"
        />
      ) : (
        <Button
          label={t('account.sendCode')}
          icon="mail-outline"
          loading={busy}
          onPress={() => {
            run(() => auth.sendCode(email)).then((ok) => ok && setCodeSent(true));
          }}
          fullWidth
          testID="account-send-code"
        />
      )}
    </CollapsibleCard>
  );
}
