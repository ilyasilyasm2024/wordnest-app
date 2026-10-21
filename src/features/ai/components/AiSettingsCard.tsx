import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, ScrollView, View } from 'react-native';

import { Button, Chip, CollapsibleCard, Text, TextField } from '@/components';
import { useSetting } from '@/features/settings/hooks';
import { makeStyles } from '@/theme';

import { aiErrorFromProvider, createDirectAi, providerDetail, type AiError } from '../client';
import { listModels } from '../../../../supabase/functions/ai-assist/providers';
import { useOwnApiKey } from '../hooks';
import { deleteApiKey, saveApiKey } from '../keyStore';
import {
  freeGeminiModels,
  maskKey,
  OWN_KEY_PROVIDERS,
  ownKeyConfig,
  ownKeyProvider,
  RECOMMENDED_GEMINI_MODEL,
  type OwnKeyProviderId,
} from '../ownKey';

type TestState =
  { status: 'idle' | 'testing' | 'ok' } | { status: 'error'; error: AiError; detail?: string };
type Models = { status: 'idle' | 'loading' } | { status: 'ready'; ids: string[] };

/**
 * Settings → AI assistant: the user's own Google Gemini key (free tier). Only free models are
 * offered. The key stays in this phone's secure storage and goes only to Google.
 */
export function AiSettingsCard({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const setting = useSetting('aiOwnKey');
  const saved = setting.value;
  const savedKey = useOwnApiKey(saved !== null);
  const hasSavedKey = saved !== null && Boolean(savedKey);
  const isOn = hasSavedKey && saved?.enabled !== false;
  const [draft, setDraft] = useState<OwnKeyProviderId | null>(null);
  const [editing, setEditing] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [draftModel, setDraftModel] = useState('');
  const [test, setTest] = useState<TestState>({ status: 'idle' });
  const [models, setModels] = useState<Models>({ status: 'idle' });

  const selected = draft ?? (isOn ? (saved?.provider ?? null) : null);
  const provider = selected ? ownKeyProvider(selected) : undefined;
  /** Typing a key: no key saved yet, or "Edit key". */
  const showKeyForm = editing || !hasSavedKey;
  const model = showKeyForm ? draftModel : (saved?.model ?? '');
  const keyForCalls = (showKeyForm ? apiKey.trim() : '') || savedKey || '';

  const reset = () => {
    setApiKey('');
    setDraftModel('');
    setTest({ status: 'idle' });
    setModels({ status: 'idle' });
  };

  const turnOff = () => {
    if (saved) setting.set({ ...saved, enabled: false });
    setDraft(null);
    setEditing(false);
    reset();
  };

  const chooseGemini = (id: OwnKeyProviderId) => {
    reset();
    if (saved && hasSavedKey) {
      // The key is still saved: switch AI back on without typing it again.
      setting.set({ ...saved, enabled: true });
      setDraft(null);
      setEditing(false);
    } else {
      setDraft(id);
      setEditing(true);
    }
  };

  const pickModel = (id: string) => {
    setTest({ status: 'idle' });
    if (showKeyForm) setDraftModel(id);
    else if (saved) setting.set({ ...saved, model: id });
  };

  /** Asks the provider which models this key can use, and preselects a good one. */
  const loadModels = async (): Promise<string | null> => {
    if (!selected || !provider) return null;
    setModels({ status: 'loading' });
    try {
      const ids = freeGeminiModels(
        await listModels(ownKeyConfig(selected, keyForCalls, provider.model), fetch),
      );
      setModels({ status: 'ready', ids });
      const current = model.trim();
      const chosen = current && ids.includes(current) ? current : (ids[0] ?? null);
      if (chosen && showKeyForm) setDraftModel(chosen);
      return chosen;
    } catch (error) {
      setModels({ status: 'idle' });
      setTest({
        status: 'error',
        error: aiErrorFromProvider(error),
        detail: providerDetail(error),
      });
      return null;
    }
  };

  /** Tests the key (typed or saved) with a tiny request; saves it only when it works. */
  const saveAndTest = async () => {
    if (!selected || !provider) return;
    const modelName = model.trim() || (await loadModels()) || provider.model;
    setTest({ status: 'testing' });
    const result = await createDirectAi(ownKeyConfig(selected, keyForCalls, modelName)).ask({
      action: 'suggestTranslation',
      term: 'hello',
      sourceLang: 'en',
      targetLang: 'fr',
    });
    if (!result.ok) {
      setTest({ status: 'error', error: result.error, detail: result.detail });
      if (result.error === 'invalidModel' && models.status !== 'ready') await loadModels();
      return;
    }
    if (showKeyForm) {
      await saveApiKey(keyForCalls);
      setting.set({ provider: selected, model: modelName, enabled: true });
      setApiKey('');
      setDraft(null);
      setEditing(false);
    }
    setTest({ status: 'ok' });
  };

  const removeKey = () =>
    Alert.alert(t('aiSettings.removeTitle'), t('aiSettings.removeMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('aiSettings.removeKey'),
        style: 'destructive',
        onPress: () => {
          deleteApiKey()
            .then(() => {
              setting.set(null);
              setDraft(null);
              setEditing(false);
              reset();
            })
            .catch(() => {});
        },
      },
    ]);

  const summary = isOn ? (ownKeyProvider(saved?.provider ?? '')?.name ?? '') : t('aiSettings.none');
  return (
    <CollapsibleCard
      section="ai"
      defaultOpen={defaultOpen}
      title={t('aiSettings.title')}
      icon="sparkles-outline"
      summary={summary}
      testID="ai-settings"
    >
      <Text variant="caption" color="secondary">
        {t('aiSettings.intro')}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        <Chip
          label={t('aiSettings.none')}
          selected={selected === null}
          onPress={turnOff}
          testID="ai-provider-none"
        />
        {OWN_KEY_PROVIDERS.map((item) => (
          <Chip
            key={item.id}
            label={item.name}
            selected={selected === item.id}
            onPress={() => chooseGemini(item.id)}
            testID={`ai-provider-${item.id}`}
          />
        ))}
      </ScrollView>
      {!selected && hasSavedKey && (
        <Text variant="caption" color="muted" testID="ai-key-kept">
          {t('aiSettings.keptWhileOff')}
        </Text>
      )}

      {provider && (
        <View style={styles.form}>
          {showKeyForm ? (
            <>
              <TextField
                label={t('aiSettings.apiKey')}
                placeholder={t('aiSettings.pasteKey')}
                value={apiKey}
                onChangeText={setApiKey}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                testID="ai-key-input"
              />
              <Button
                label={t('aiSettings.getKey', { provider: provider.name })}
                icon="open-outline"
                variant="ghost"
                size="sm"
                onPress={() => {
                  Linking.openURL(provider.keyUrl).catch(() => {});
                }}
                testID="ai-get-key"
              />
            </>
          ) : (
            <View style={styles.keyRow}>
              <View style={styles.grow}>
                <Text variant="label" color="secondary">
                  {t('aiSettings.apiKey')}
                </Text>
                <Text variant="bodySmall" testID="ai-key-masked">
                  {maskKey(savedKey ?? '')}
                </Text>
              </View>
              <Button
                label={t('aiSettings.editKey')}
                icon="create-outline"
                variant="secondary"
                size="sm"
                onPress={() => {
                  reset();
                  setDraftModel(saved?.model ?? '');
                  setEditing(true);
                }}
                testID="ai-key-edit"
              />
            </View>
          )}

          <View style={styles.modelRow}>
            <Text variant="label" color="secondary" style={styles.grow}>
              {t('aiSettings.model')}
            </Text>
            <Button
              label={
                models.status === 'ready'
                  ? t('aiSettings.reloadModels')
                  : t('aiSettings.loadModels')
              }
              icon="list-outline"
              variant="ghost"
              size="sm"
              loading={models.status === 'loading'}
              disabled={models.status === 'loading' || !keyForCalls}
              onPress={() => {
                loadModels().catch(() => {});
              }}
              testID="ai-load-models"
            />
          </View>
          <Text variant="bodySmall" testID="ai-model-current">
            {model.trim() || t('aiSettings.modelAuto')}
          </Text>
          {models.status === 'ready' &&
            (models.ids.length === 0 ? (
              <Text variant="caption" color="warning" testID="ai-models-empty">
                {t('aiSettings.noModels')}
              </Text>
            ) : (
              <ScrollView style={styles.modelList} nestedScrollEnabled testID="ai-models">
                <View style={styles.modelChips}>
                  {models.ids.map((id) => (
                    <Chip
                      key={id}
                      label={
                        id === RECOMMENDED_GEMINI_MODEL
                          ? `★ ${id} · ${t('aiSettings.recommended')}`
                          : id
                      }
                      selected={model.trim() === id}
                      onPress={() => pickModel(id)}
                      testID={`ai-model-${id}`}
                    />
                  ))}
                </View>
              </ScrollView>
            ))}
          <Text variant="caption" color="secondary">
            {t('aiSettings.freeNote')}
          </Text>
          <Text variant="caption" color="muted">
            {t('aiSettings.privacy', { provider: provider.name })}
          </Text>
          <Button
            label={showKeyForm ? t('aiSettings.saveTest') : t('aiSettings.testAgain')}
            icon="checkmark-circle-outline"
            loading={test.status === 'testing'}
            disabled={test.status === 'testing' || !keyForCalls}
            onPress={() => {
              saveAndTest().catch(() => setTest({ status: 'error', error: 'network' }));
            }}
            fullWidth
            testID="ai-save-test"
          />
          {showKeyForm && hasSavedKey && (
            <Button
              label={t('common.cancel')}
              variant="ghost"
              size="sm"
              onPress={() => {
                setEditing(false);
                reset();
              }}
              testID="ai-key-cancel"
            />
          )}
          {!showKeyForm && (
            <Button
              label={t('aiSettings.removeKey')}
              icon="trash-outline"
              variant="ghost"
              size="sm"
              onPress={removeKey}
              testID="ai-key-remove"
            />
          )}
          {test.status === 'ok' && (
            <Text variant="caption" color="success" testID="ai-test-ok">
              {t('aiSettings.works')}
            </Text>
          )}
          {test.status === 'error' && (
            <View>
              <Text variant="caption" color="danger" testID="ai-test-error">
                {test.error === 'rateLimited'
                  ? t('aiSettings.providerLimit')
                  : t(`ai.errors.${test.error}`)}
              </Text>
              {test.detail ? (
                <Text variant="caption" color="muted" testID="ai-test-detail">
                  {test.detail}
                </Text>
              ) : null}
            </View>
          )}
        </View>
      )}
    </CollapsibleCard>
  );
}

const useStyles = makeStyles((theme) => ({
  chips: { gap: theme.spacing.sm },
  form: { gap: theme.spacing.sm },
  grow: { flex: 1 },
  modelRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  modelList: { maxHeight: theme.sizes.chartHeight * 2 },
  modelChips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
}));
