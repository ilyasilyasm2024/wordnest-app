import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { Button, EmptyState, IconButton, Screen, Text } from '@/components';
import { DeckActionsSheet } from '@/features/decks/components/DeckActionsSheet';
import { DeckLanguageFilter } from '@/features/decks/components/DeckLanguageFilter';
import { DeckRow } from '@/features/decks/components/DeckRow';
import { useDecks } from '@/features/decks/hooks';
import { filterByPair, languagePairs } from '@/features/decks/languagePairs';
import { useShouldOpenOnboarding } from '@/features/onboarding/launch';
import { DailyGoalCard } from '@/features/streak/components/DailyGoalCard';
import { useDailyProgress } from '@/features/streak/hooks';
import { useNextDueByDeck, useStudyCountsByDeck } from '@/features/study/hooks';
import { useFocusNow } from '@/lib/useFocusNow';
import { makeStyles } from '@/theme';

export default function DecksScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useStyles();
  const decks = useDecks();
  const at = useFocusNow();
  const counts = useStudyCountsByDeck(at);
  const nextDue = useNextDueByDeck(at);
  const [sheetDeckId, setSheetDeckId] = useState<string | null>(null);
  const [pair, setPair] = useState<string | null>(null);
  const pairs = languagePairs(decks);
  const shown = filterByPair(decks, pair);
  const sheetDeck = decks.find((deck) => deck.id === sheetDeckId) ?? null;
  const daily = useDailyProgress(at);
  const openOnboarding = useShouldOpenOnboarding();
  const createDeck = () => router.push('/deck/new');

  if (openOnboarding) return <Redirect href="/onboarding" />;

  return (
    <Screen
      title={t('decks.title')}
      testID="screen-decks"
      headerRight={
        <View style={styles.headerActions}>
          <IconButton
            icon="cloud-upload-outline"
            size="lg"
            accessibilityLabel={t('importExport.importCsv')}
            onPress={() => router.push('/import')}
            testID="import-csv-new"
          />
          <IconButton
            icon="search"
            size="lg"
            accessibilityLabel={t('search.openSearch')}
            onPress={() => router.push('/search')}
            testID="open-search"
          />
          <IconButton
            icon="add-circle"
            size="lg"
            accessibilityLabel={t('decks.create')}
            onPress={createDeck}
            testID="add-deck"
          />
        </View>
      }
    >
      {decks.length === 0 ? (
        <EmptyState
          icon="albums-outline"
          title={t('decks.emptyTitle')}
          message={t('decks.emptyMessage')}
          actionLabel={t('decks.create')}
          onAction={createDeck}
          testID="decks-empty"
        >
          <Button
            label={t('starter.browse')}
            icon="library-outline"
            variant="secondary"
            onPress={() => router.push('/starter')}
            testID="open-starter-empty"
          />
        </EmptyState>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(deck) => deck.id}
          renderItem={({ item }) => (
            <DeckRow
              deck={item}
              counts={counts[item.id]}
              nextDueAt={nextDue[item.id]}
              now={at}
              onPress={() => router.push(`/deck/${item.id}`)}
              onLongPress={() => setSheetDeckId(item.id)}
            />
          )}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.header}>
              <DailyGoalCard progress={daily} />
              {pairs.length > 1 && (
                <DeckLanguageFilter
                  pairs={pairs}
                  value={shown.length < decks.length ? pair : null}
                  onChange={setPair}
                />
              )}
              <Text variant="caption" color="muted" align="center" testID="decks-long-press-hint">
                {t('decks.longPressHint')}
              </Text>
            </View>
          }
          ListFooterComponent={
            <View style={styles.footer}>
              <Button
                label={t('decks.addNew')}
                icon="add"
                variant="secondary"
                onPress={createDeck}
                fullWidth
                testID="add-deck-footer"
              />
              <Button
                label={t('starter.browse')}
                icon="library-outline"
                variant="secondary"
                onPress={() => router.push('/starter')}
                fullWidth
                testID="open-starter"
              />
            </View>
          }
          testID="decks-list"
        />
      )}
      <DeckActionsSheet
        deck={sheetDeck}
        counts={sheetDeck ? counts[sheetDeck.id] : undefined}
        onClose={() => setSheetDeckId(null)}
      />
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  list: { gap: theme.spacing.sm, paddingBottom: theme.spacing.xl },
  header: { gap: theme.spacing.sm },
  footer: { gap: theme.spacing.sm },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
}));
