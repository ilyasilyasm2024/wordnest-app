import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { EmptyState, Screen, Text, TextField } from '@/components';
import { CardRow } from '@/features/cards/components/CardRow';
import { useDebouncedValue, useFilteredCards } from '@/features/search/hooks';
import { useTagsByCard } from '@/features/tags/hooks';
import { makeStyles } from '@/theme';

/** Search every deck: words, translations, examples and notes. */
export default function SearchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useStyles();
  const [text, setText] = useState('');
  const query = useDebouncedValue(text);
  const results = useFilteredCards(undefined, { query, sort: 'az' });
  const tagsByCard = useTagsByCard();
  const searching = query.trim().length > 0;

  return (
    <Screen edges={['bottom']} testID="screen-search">
      <TextField
        value={text}
        onChangeText={setText}
        placeholder={t('search.globalPlaceholder')}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        testID="global-search-input"
      />
      {!searching ? (
        <EmptyState
          icon="search-outline"
          title={t('search.title')}
          message={t('search.typeToSearch')}
          testID="search-idle"
        />
      ) : (
        <View style={styles.results}>
          <Text variant="caption" color="muted" testID="global-result-count">
            {t('search.resultCount', { count: results.length })}
          </Text>
          <FlatList
            data={results}
            keyExtractor={(card) => card.id}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text color="muted" align="center" style={styles.none} testID="global-no-results">
                {t('search.noResults')}
              </Text>
            }
            renderItem={({ item }) => (
              <CardRow
                card={item}
                language={item.deckSourceLang}
                deckName={item.deckName}
                tags={tagsByCard.get(item.id)}
                onPress={() => router.push(`/deck/${item.deckId}/card/${item.id}`)}
              />
            )}
            testID="global-results"
          />
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  results: { flex: 1, gap: theme.spacing.xs },
  none: { padding: theme.spacing.xl },
}));
