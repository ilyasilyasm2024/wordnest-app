import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Text } from '@/components';
import type { CardInput } from '@/features/cards/validation';
import { makeStyles } from '@/theme';

import type { AiError, AiResult } from '../client';
import { useAiGate } from '../hooks';
import { ReportAiButton } from './ReportAiButton';

type Suggestion = Extract<AiResult, { action: 'suggestTranslation' }>;
type Examples = Extract<AiResult, { action: 'generateExamples' }>['examples'];

type Props = {
  term: string;
  translation: string;
  sourceLang: string;
  targetLang: string;
  /** Fills form fields; the user still saves the card themselves. */
  onUse: (patch: Partial<CardInput>) => void;
};

/** "✨ Suggest" in the card editor (signed-in builds with cloud only). */
export function AiCardHelper({ term, translation, sourceLang, targetLang, onUse }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const { ai, source, ensureAi } = useAiGate();
  const [busy, setBusy] = useState<'translation' | 'examples' | null>(null);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [examples, setExamples] = useState<Examples>([]);
  const [error, setError] = useState<AiError | null>(null);

  const hasTerm = term.trim().length > 0;

  const suggest = async () => {
    if (!ensureAi() || !ai) return;
    setBusy('translation');
    setError(null);
    const result = await ai.ask({ action: 'suggestTranslation', term, sourceLang, targetLang });
    setBusy(null);
    if (result.ok) setSuggestion(result.value);
    else setError(result.error);
  };
  const generateExamples = async () => {
    if (!ensureAi() || !ai) return;
    setBusy('examples');
    setError(null);
    const result = await ai.ask({
      action: 'generateExamples',
      term,
      translation,
      sourceLang,
      targetLang,
    });
    setBusy(null);
    if (result.ok) setExamples(result.value.examples);
    else setError(result.error);
  };

  return (
    <View style={styles.block} testID="ai-helper">
      <View style={styles.row}>
        <Button
          label={t('ai.suggestTranslation')}
          icon="sparkles-outline"
          variant="secondary"
          size="sm"
          loading={busy === 'translation'}
          disabled={!hasTerm || busy !== null}
          onPress={() => {
            suggest().catch(() => {});
          }}
          testID="ai-suggest"
        />
        <Button
          label={t('ai.suggestExamples')}
          icon="sparkles-outline"
          variant="secondary"
          size="sm"
          loading={busy === 'examples'}
          disabled={!hasTerm || busy !== null}
          onPress={() => {
            generateExamples().catch(() => {});
          }}
          testID="ai-examples"
        />
      </View>
      {error && (
        <Text variant="caption" color="danger" testID="ai-error">
          {error === 'rateLimited' && source === 'ownKey'
            ? t('aiSettings.providerLimit')
            : t(`ai.errors.${error}`)}
        </Text>
      )}
      {suggestion && (
        <Card testID="ai-suggestion">
          <View style={styles.titleRow}>
            <Text variant="subheading" style={styles.grow} testID="ai-suggestion-translation">
              {suggestion.translation}
            </Text>
            <ReportAiButton
              action="suggestTranslation"
              input={term}
              output={[suggestion.translation, suggestion.example, suggestion.exampleTranslation]
                .filter(Boolean)
                .join(' — ')}
              onReported={() => setSuggestion(null)}
              testID="ai-report-suggestion"
            />
          </View>
          {suggestion.example ? (
            <Text variant="bodySmall" color="secondary">
              {suggestion.example}
              {suggestion.exampleTranslation ? ` — ${suggestion.exampleTranslation}` : ''}
            </Text>
          ) : null}
          <Button
            label={t('ai.use')}
            size="sm"
            onPress={() => {
              onUse({
                translation: suggestion.translation,
                ...(suggestion.example
                  ? {
                      example: suggestion.example,
                      exampleTranslation: suggestion.exampleTranslation,
                    }
                  : {}),
              });
              setSuggestion(null);
            }}
            testID="ai-use-suggestion"
          />
        </Card>
      )}
      {examples.map((example, index) => (
        <Card key={`${index}-${example.text}`} testID={`ai-example-${index}`}>
          <View style={styles.titleRow}>
            <Text variant="bodySmall" style={styles.grow}>
              {example.text}
            </Text>
            <ReportAiButton
              action="generateExamples"
              input={term}
              output={`${example.text} — ${example.translation}`}
              onReported={() => setExamples(examples.filter((_, i) => i !== index))}
              testID={`ai-report-example-${index}`}
            />
          </View>
          {example.translation ? (
            <Text variant="caption" color="secondary">
              {example.translation}
            </Text>
          ) : null}
          <Button
            label={t('ai.use')}
            size="sm"
            variant="ghost"
            onPress={() => {
              onUse({ example: example.text, exampleTranslation: example.translation });
              setExamples([]);
            }}
            testID={`ai-use-example-${index}`}
          />
        </Card>
      ))}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  block: { gap: theme.spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  grow: { flex: 1 },
}));
