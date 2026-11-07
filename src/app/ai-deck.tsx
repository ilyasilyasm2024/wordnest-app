import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  Screen,
  Stepper,
  Text,
  TextField,
} from '@/components';
import { notifyChanged, useDb } from '@/db';
import type { AiError, AiResult } from '@/features/ai/client';
import { ReportAiButton } from '@/features/ai/components/ReportAiButton';
import { useAi } from '@/features/ai/hooks';
import { getKnownTerms } from '@/features/ai/repository';
import { LanguagePicker } from '@/features/decks/components/LanguagePicker';
import { useDecks } from '@/features/decks/hooks';
import { importCards, importIntoNewDeck } from '@/features/import-export/repository';
import { now } from '@/lib/time';
import { makeStyles } from '@/theme';

import { MAX_DECK_CARDS, normalizeTerm } from '../../supabase/functions/ai-assist/logic';

type Generated = Extract<AiResult, { action: 'generateDeckFromTopic' }>['cards'];

/**
 * "20 kitchen words EN → AR": generate, review & edit, then save as a new deck or add to a deck
 * (`?deckId=…` preselects it). Words the user already has are never suggested again.
 */
export default function AiDeckScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const styles = useStyles();
  const db = useDb();
  const { ai } = useAi();
  const params = useLocalSearchParams<{ deckId?: string; topic?: string }>();
  const decks = useDecks();
  const [chosenDeckId, setChosenDeckId] = useState<string | null>(params.deckId ?? null);
  const targetDeck = decks.find((deck) => deck.id === chosenDeckId) ?? null;
  const [topic, setTopic] = useState(params.topic ?? '');
  const [count, setCount] = useState(10);
  const [pickedSource, setSourceLang] = useState('en');
  const [pickedTarget, setTargetLang] = useState(
    i18n.language === 'fr' || i18n.language === 'de' ? i18n.language : 'ar',
  );
  const sourceLang = targetDeck?.sourceLang ?? pickedSource;
  const targetLang = targetDeck?.targetLang ?? pickedTarget;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AiError | 'noNewWords' | null>(null);
  const [cards, setCards] = useState<Generated | null>(null);
  const [deckName, setDeckName] = useState('');

  if (!ai) {
    return (
      <Screen edges={['bottom']} testID="screen-ai-deck">
        <EmptyState
          icon="sparkles-outline"
          title={t('ai.signInTitle')}
          message={t('ai.signInMessage')}
          actionLabel={t('ai.openSettings')}
          onAction={() => router.navigate({ pathname: '/settings', params: { open: 'ai' } })}
          testID="ai-deck-signed-out"
        />
      </Screen>
    );
  }

  const known = getKnownTerms(db, targetDeck ? { deckId: targetDeck.id } : { sourceLang });

  /** First run replaces the preview; "more" appends new words, avoiding the ones shown too. */
  const generate = async (more: boolean) => {
    setBusy(true);
    setError(null);
    const shown = more ? (cards ?? []).map((card) => card.term) : [];
    const result = await ai.ask({
      action: 'generateDeckFromTopic',
      topic,
      count,
      sourceLang,
      targetLang,
      exclude: [...shown, ...known],
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    // The AI is told to avoid known words; this makes sure of it.
    const avoid = new Set([...shown, ...known].map(normalizeTerm));
    const fresh = result.value.cards.filter((card) => !avoid.has(normalizeTerm(card.term)));
    setCards(more ? [...(cards ?? []), ...fresh] : fresh);
    if (!more) setDeckName(topic.trim());
    if (fresh.length === 0) setError('noNewWords');
  };

  const edit = (index: number, patch: Partial<Generated[number]>) =>
    setCards((current) =>
      current ? current.map((card, i) => (i === index ? { ...card, ...patch } : card)) : current,
    );
  const kept = (cards ?? []).filter((card) => card.term.trim() && card.translation.trim());

  const save = () => {
    const items = kept.map((card, index) => ({
      line: index + 1,
      input: { term: card.term, translation: card.translation, example: card.example },
      tags: [],
    }));
    let deckId: string;
    if (targetDeck) {
      importCards(db, targetDeck.id, items, 'skip', now());
      deckId = targetDeck.id;
    } else {
      deckId = importIntoNewDeck(
        db,
        { name: deckName.trim() || topic.trim(), sourceLang, targetLang, color: '0' },
        items,
        'keep',
        now(),
      ).deck.id;
    }
    notifyChanged('decks', 'cards', 'card_progress');
    router.replace(`/deck/${deckId}`);
  };

  return (
    <Screen scroll edges={['bottom']} testID="screen-ai-deck">
      <Card>
        <Text variant="label" color="secondary">
          {t('ai.saveTo')}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <Chip
            label={t('ai.newDeck')}
            selected={!targetDeck}
            onPress={() => setChosenDeckId(null)}
            testID="ai-to-new"
          />
          {decks.map((deck) => (
            <Chip
              key={deck.id}
              label={deck.name}
              selected={targetDeck?.id === deck.id}
              onPress={() => setChosenDeckId(deck.id)}
              testID={`ai-to-${deck.id}`}
            />
          ))}
        </ScrollView>
        <TextField
          label={t('ai.topic')}
          placeholder={t('ai.topicPlaceholder')}
          value={topic}
          onChangeText={setTopic}
          testID="ai-topic"
        />
        <Stepper
          label={t('ai.count')}
          value={count}
          min={5}
          max={MAX_DECK_CARDS}
          step={5}
          onChange={setCount}
          testID="ai-count"
        />
        {!targetDeck && (
          <>
            <Text variant="label" color="secondary">
              {t('decks.sourceLang')}
            </Text>
            <LanguagePicker value={sourceLang} onChange={setSourceLang} testIDPrefix="ai-source" />
            <Text variant="label" color="secondary">
              {t('decks.targetLang')}
            </Text>
            <LanguagePicker value={targetLang} onChange={setTargetLang} testIDPrefix="ai-target" />
          </>
        )}
        {known.length > 0 && (
          <Text variant="caption" color="secondary" testID="ai-avoid">
            {t('ai.avoiding', { count: known.length })}
          </Text>
        )}
        <Button
          label={cards ? t('ai.regenerate') : t('ai.generate')}
          icon="sparkles-outline"
          loading={busy}
          disabled={!topic.trim() || sourceLang === targetLang || busy}
          onPress={() => {
            generate(false).catch(() => {});
          }}
          fullWidth
          testID="ai-generate"
        />
        {error && (
          <Text color="danger" testID="ai-error">
            {error === 'noNewWords' ? t('ai.noNewWords') : t(`ai.errors.${error}`)}
          </Text>
        )}
      </Card>

      {cards && (
        <>
          <Text variant="caption" color="secondary">
            {t('ai.reviewHint')}
          </Text>
          {cards.map((card, index) => (
            <Card key={index} testID={`ai-card-${index}`}>
              <View style={styles.row}>
                <View style={styles.grow}>
                  <TextField
                    value={card.term}
                    onChangeText={(term) => edit(index, { term })}
                    testID={`ai-card-${index}-term`}
                  />
                  <TextField
                    value={card.translation}
                    onChangeText={(translation) => edit(index, { translation })}
                    testID={`ai-card-${index}-translation`}
                  />
                  {card.example ? (
                    <Text variant="caption" color="secondary">
                      {card.example}
                    </Text>
                  ) : null}
                </View>
                <ReportAiButton
                  action="generateDeckFromTopic"
                  input={topic}
                  output={[card.term, card.translation, card.example].filter(Boolean).join(' — ')}
                  onReported={() => setCards(cards.filter((_, i) => i !== index))}
                  testID={`ai-card-${index}-report`}
                />
                <IconButton
                  icon="trash-outline"
                  accessibilityLabel={t('ai.remove')}
                  onPress={() => setCards(cards.filter((_, i) => i !== index))}
                  testID={`ai-card-${index}-remove`}
                />
              </View>
            </Card>
          ))}
          <Button
            label={t('ai.more')}
            icon="add-circle-outline"
            variant="secondary"
            loading={busy}
            disabled={busy || cards.length + count > MAX_DECK_CARDS * 4}
            onPress={() => {
              generate(true).catch(() => {});
            }}
            fullWidth
            testID="ai-more"
          />
          {!targetDeck && (
            <TextField
              label={t('importExport.deckName')}
              value={deckName}
              onChangeText={setDeckName}
              testID="ai-deck-name"
            />
          )}
          <Button
            label={
              targetDeck
                ? t('ai.addTo', { count: kept.length, name: targetDeck.name })
                : t('ai.save', { count: kept.length })
            }
            icon="checkmark"
            size="lg"
            disabled={kept.length === 0}
            onPress={save}
            fullWidth
            testID="ai-save"
          />
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm },
  chips: { gap: theme.spacing.sm },
  grow: { flex: 1, gap: theme.spacing.xs },
}));
