import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Chip, IconButton, Text, TextField } from '@/components';
import type { Tag } from '@/db/schema';
import { makeStyles } from '@/theme';

import type { CardStatus } from '../../study/scheduler/status';
import { SORT_ORDERS, type SortOrder } from '../query';

export type FilterState = { text: string; status?: CardStatus; tagId?: string; sort: SortOrder };

type Props = {
  value: FilterState;
  onChange: (next: FilterState) => void;
  tags: readonly Tag[];
  resultCount: number;
};

const STATUSES: (CardStatus | undefined)[] = [undefined, 'new', 'learning', 'mastered'];
const statusKey = (status?: CardStatus) =>
  status ? `search.status${status[0].toUpperCase()}${status.slice(1)}` : 'search.statusAll';
const sortKey = (sort: SortOrder) =>
  ({
    newest: 'search.sortNewest',
    az: 'search.sortAz',
    due: 'search.sortDue',
    hardest: 'search.sortHardest',
  })[sort];

/** Search field, status and tag filters, and sort order for a list of cards. */
export function CardFilterBar({ value, onChange, tags, resultCount }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const set = (patch: Partial<FilterState>) => onChange({ ...value, ...patch });

  return (
    <View style={styles.container}>
      <View style={styles.searchRow}>
        <View style={styles.grow}>
          <TextField
            value={value.text}
            onChangeText={(text) => set({ text })}
            placeholder={t('search.placeholder')}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            testID="card-search-input"
          />
        </View>
        {value.text ? (
          <IconButton
            icon="close-circle"
            color="muted"
            accessibilityLabel={t('search.clear')}
            onPress={() => set({ text: '' })}
            testID="card-search-clear"
          />
        ) : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {STATUSES.map((status) => (
          <Chip
            key={status ?? 'all'}
            label={t(statusKey(status))}
            selected={value.status === status}
            onPress={() => set({ status })}
            testID={`filter-status-${status ?? 'all'}`}
          />
        ))}
        {tags.map((tag) => (
          <Chip
            key={tag.id}
            label={`#${tag.name}`}
            selected={value.tagId === tag.id}
            onPress={() => set({ tagId: value.tagId === tag.id ? undefined : tag.id })}
            testID={`filter-tag-${tag.name}`}
          />
        ))}
      </ScrollView>
      <View style={styles.sortRow}>
        <Text variant="caption" color="muted">
          {t('search.sortLabel')}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {SORT_ORDERS.map((sort) => (
            <Chip
              key={sort}
              label={t(sortKey(sort))}
              selected={value.sort === sort}
              onPress={() => set({ sort })}
              testID={`sort-${sort}`}
            />
          ))}
        </ScrollView>
      </View>
      <Text variant="caption" color="muted" testID="card-result-count">
        {t('search.resultCount', { count: resultCount })}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { gap: theme.spacing.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  grow: { flex: 1 },
  row: { gap: theme.spacing.sm },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
}));
