import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, ScrollView, View } from 'react-native';

import { Button, Chip, EmptyState, IconButton, Screen, Snackbar, Text } from '@/components';
import { useAiGate } from '@/features/ai/hooks';
import { BulkActionBar } from '@/features/bulk/components/BulkActionBar';
import { useBulkActions } from '@/features/bulk/hooks';
import { CardRow } from '@/features/cards/components/CardRow';
import { useCardActions, useCards } from '@/features/cards/hooks';
import { useDeck, useDecks } from '@/features/decks/hooks';
import { exportCsv, exportFileName } from '@/features/import-export/csv';
import { shareCsvFile } from '@/features/import-export/files';
import { getExportCards } from '@/features/import-export/repository';
import { useDb } from '@/db';
import { CardFilterBar, type FilterState } from '@/features/search/components/CardFilterBar';
import { useDebouncedValue, useFilteredCards } from '@/features/search/hooks';
import { ModePicker } from '@/features/study/components/ModePicker';
import { useDifficultyLevels, useLastStudyMode, useStudyCount } from '@/features/study/hooks';
import { resolveMode } from '@/features/study/modes';
import { useDeckTags, useTagsByCard } from '@/features/tags/hooks';
import { useFocusNow } from '@/lib/useFocusNow';
import { makeStyles } from '@/theme';

export default function DeckScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useStyles();
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const db = useDb();
  const deck = useDeck(deckId);
  const cards = useCards(deckId);
  const [studyTagId, setStudyTagId] = useState<string | undefined>(undefined);
  const deckTags = useDeckTags(deckId);
  const tagsByCard = useTagsByCard(deckId);
  const activeTagId = deckTags.some((tag) => tag.id === studyTagId) ? studyTagId : undefined;
  const toStudy = useStudyCount({ deckId, tagId: activeTagId }, useFocusNow());
  const lastMode = useLastStudyMode(deckId);
  const levels = useDifficultyLevels(deckId);
  const [filters, setFilters] = useState<FilterState>({ text: '', sort: 'newest' });
  const query = useDebouncedValue(filters.text);
  const allDecks = useDecks();
  const bulk = useBulkActions();
  const cardActions = useCardActions();
  const { ensureAi } = useAiGate();
  /** Selected card ids; null when not in selection mode. */
  const [selection, setSelection] = useState<ReadonlySet<string> | null>(null);
  const [snack, setSnack] = useState<{ message: string; undo?: () => void } | null>(null);
  const visible = useFilteredCards(deckId, {
    query,
    status: filters.status,
    tagId: deckTags.some((tag) => tag.id === filters.tagId) ? filters.tagId : undefined,
    sort: filters.sort,
  });

  if (!deck) {
    return (
      <Screen edges={['bottom']} testID="screen-deck">
        <EmptyState icon="alert-circle-outline" title={t('decks.notFound')} />
      </Screen>
    );
  }

  const addCard = () => router.push(`/deck/${deck.id}/card/new`);
  const selectedIds = selection ? [...selection] : [];
  const toggle = (id: string) =>
    setSelection((current) => {
      const next = new Set(current ?? []);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const finishBulk = (message: string, undo?: () => void) => {
    setSelection(null);
    setSnack({ message, undo });
  };
  const exportDeck = async () => {
    const rows = getExportCards(db, deck.id);
    if (rows.length === 0) {
      Alert.alert(t('importExport.exportEmpty'));
      return;
    }
    await shareCsvFile(
      exportFileName(deck.name),
      exportCsv(rows),
      t('importExport.exportTitle', { name: deck.name }),
    ).catch(() => {});
  };
  const language = (code: string) => t(`languages.${code}`, { defaultValue: code });

  const header = (
    <View style={styles.headerBlock}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="heading" numberOfLines={2} testID="deck-title">
            {deck.name}
          </Text>
          <Text variant="bodySmall" color="secondary">
            {t('decks.languagePair', {
              source: language(deck.sourceLang),
              target: language(deck.targetLang),
            })}
            {' · '}
            {t('decks.cardCount', { count: cards.length })}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <IconButton
            icon="cloud-upload-outline"
            accessibilityLabel={t('importExport.importCsv')}
            onPress={() => router.push({ pathname: '/import', params: { deckId: deck.id } })}
            testID="import-csv"
          />
          <IconButton
            icon="paper-plane-outline"
            accessibilityLabel={t('share.title')}
            onPress={() => router.push({ pathname: '/share-deck', params: { deckId: deck.id } })}
            testID="share-deck"
          />
          <IconButton
            icon="share-outline"
            accessibilityLabel={t('importExport.exportCsv')}
            onPress={exportDeck}
            testID="export-csv"
          />
          <IconButton
            icon="create-outline"
            accessibilityLabel={t('decks.editDeck')}
            onPress={() => router.push(`/deck/${deck.id}/edit`)}
            testID="edit-deck"
          />
        </View>
      </View>

      {cards.length > 0 && (
        <View style={styles.study}>
          <ModePicker
            value={resolveMode(lastMode.mode, cards.length)}
            onChange={lastMode.setMode}
            cardCount={cards.length}
          />
          {deckTags.length > 0 && (
            <View style={styles.study}>
              <Text variant="label" color="secondary">
                {t('tags.studyOnly')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <Chip
                  label={t('tags.all')}
                  selected={!activeTagId}
                  onPress={() => setStudyTagId(undefined)}
                  testID="study-tag-all"
                />
                {deckTags.map((tag) => (
                  <Chip
                    key={tag.id}
                    label={`#${tag.name}`}
                    selected={activeTagId === tag.id}
                    onPress={() => setStudyTagId(tag.id)}
                    testID={`study-tag-${tag.name}`}
                  />
                ))}
              </ScrollView>
            </View>
          )}
          <Button
            label={t('study.start')}
            icon="school-outline"
            size="lg"
            onPress={() =>
              router.push({
                pathname: '/study',
                params: {
                  deckId: deck.id,
                  mode: resolveMode(lastMode.mode, cards.length),
                  ...(activeTagId ? { tagId: activeTagId } : {}),
                },
              })
            }
            disabled={toStudy === 0}
            fullWidth
            testID="study-deck"
          />
          <Text variant="caption" color="secondary" align="center" testID="study-count">
            {toStudy === 0 ? t('study.nothingTitle') : t('study.toStudy', { count: toStudy })}
          </Text>
          {toStudy === 0 && (
            <Button
              label={t('study.practice')}
              icon="refresh-outline"
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/study',
                  params: {
                    deckId: deck.id,
                    mode: resolveMode(lastMode.mode, cards.length),
                    practice: '1',
                    ...(activeTagId ? { tagId: activeTagId } : {}),
                  },
                })
              }
              fullWidth
              testID="practice-deck"
            />
          )}
          <CardFilterBar
            value={filters}
            onChange={setFilters}
            tags={deckTags}
            resultCount={visible.length}
          />
          <Text variant="caption" color="muted" testID="bulk-hint">
            {t('bulk.hint')}
          </Text>
        </View>
      )}
    </View>
  );

  if (cards.length === 0) {
    return (
      <Screen edges={['bottom']} testID="screen-deck">
        <Stack.Screen options={{ title: deck.name }} />
        {header}
        <EmptyState
          icon="document-text-outline"
          title={t('cards.emptyTitle')}
          message={t('cards.emptyMessage')}
          actionLabel={t('cards.add')}
          onAction={addCard}
          testID="cards-empty"
        />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']} testID="screen-deck">
      <Stack.Screen options={{ title: deck.name }} />
      {selection && (
        <BulkActionBar
          count={selection.size}
          otherDecks={allDecks.filter((other) => other.id !== deck.id)}
          onSelectAll={() => setSelection(new Set(visible.map((card) => card.id)))}
          onCancel={() => setSelection(null)}
          onMove={(targetId) =>
            finishBulk(t('bulk.moved', { count: bulk.move(selectedIds, targetId) }))
          }
          onTag={(name) => {
            bulk.tag(selectedIds, name);
            finishBulk(t('bulk.tagged', { count: selectedIds.length }));
          }}
          onReset={() => {
            bulk.reset(selectedIds);
            finishBulk(t('bulk.resetDone', { count: selectedIds.length }));
          }}
          onDelete={() => {
            const ids = selectedIds;
            const count = bulk.remove(ids);
            finishBulk(t('bulk.deleted', { count }), () => bulk.restore(ids));
          }}
        />
      )}
      <FlatList
        data={visible}
        keyExtractor={(card) => card.id}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={styles.listHeader}
        ListEmptyComponent={
          <Text color="muted" align="center" style={styles.noResults} testID="cards-no-results">
            {t('search.noResults')}
          </Text>
        }
        renderItem={({ item }) => (
          <CardRow
            card={item}
            level={levels.get(item.id) ?? 0}
            language={deck.sourceLang}
            tags={tagsByCard.get(item.id)}
            selecting={selection !== null}
            selected={selection?.has(item.id) ?? false}
            onLongPress={() => toggle(item.id)}
            onToggleFavorite={() => cardActions.toggleFavorite(item.id)}
            onPress={() =>
              selection ? toggle(item.id) : router.push(`/deck/${deck.id}/card/${item.id}`)
            }
          />
        )}
        keyboardShouldPersistTaps="handled"
        style={styles.list}
        testID="cards-list"
      />
      {snack && (
        <Snackbar
          message={snack.message}
          actionLabel={snack.undo ? t('bulk.undo') : undefined}
          onAction={snack.undo}
          onHide={() => setSnack(null)}
          testID="snackbar"
        />
      )}
      {!selection && (
        <Button
          label={t('ai.addWords')}
          icon="sparkles-outline"
          variant="secondary"
          onPress={() => {
            if (ensureAi()) router.push({ pathname: '/ai-deck', params: { deckId: deck.id } });
          }}
          fullWidth
          testID="ai-add-words"
        />
      )}
      {!selection && (
        <Button
          label={t('cards.add')}
          icon="add"
          variant="secondary"
          onPress={addCard}
          fullWidth
          testID="add-card"
        />
      )}
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  headerBlock: { gap: theme.spacing.md },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.md },
  headerText: { flex: 1, gap: theme.spacing.xs },
  headerActions: { flexDirection: 'row', gap: theme.spacing.xs },
  study: { gap: theme.spacing.xs },
  chipRow: { gap: theme.spacing.sm },
  list: { flex: 1 },
  listHeader: { marginBottom: theme.spacing.md },
  noResults: { padding: theme.spacing.xl },
}));
