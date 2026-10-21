import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, View } from 'react-native';

import { Button, Card, Chip, Text, TextField } from '@/components';
import type { Deck } from '@/db/schema';
import { makeStyles } from '@/theme';

type Props = {
  count: number;
  /** Decks the selection can be moved to. */
  otherDecks: readonly Pick<Deck, 'id' | 'name'>[];
  onSelectAll: () => void;
  onCancel: () => void;
  onMove: (deckId: string) => void;
  onTag: (name: string) => void;
  onReset: () => void;
  onDelete: () => void;
};

/** Actions on the selected cards: move, tag, reset progress, delete. */
export function BulkActionBar({
  count,
  otherDecks,
  onSelectAll,
  onCancel,
  onMove,
  onTag,
  onReset,
  onDelete,
}: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [panel, setPanel] = useState<'move' | 'tag' | null>(null);
  const [tagName, setTagName] = useState('');
  const disabled = count === 0;

  const confirmReset = () =>
    Alert.alert(t('bulk.resetConfirmTitle'), t('bulk.resetConfirmMessage', { count }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('bulk.reset'), style: 'destructive', onPress: onReset },
    ]);

  return (
    <Card style={styles.bar} testID="bulk-bar">
      <View style={styles.header}>
        <Text variant="subheading" testID="bulk-count">
          {t('bulk.selected', { count })}
        </Text>
        <View style={styles.row}>
          <Button
            label={t('bulk.selectAll')}
            variant="ghost"
            size="sm"
            onPress={onSelectAll}
            testID="bulk-select-all"
          />
          <Button
            label={t('bulk.cancel')}
            variant="ghost"
            size="sm"
            onPress={onCancel}
            testID="bulk-cancel"
          />
        </View>
      </View>
      <View style={styles.row}>
        <Button
          label={t('bulk.move')}
          icon="swap-horizontal-outline"
          variant="secondary"
          size="sm"
          disabled={disabled}
          onPress={() => setPanel(panel === 'move' ? null : 'move')}
          testID="bulk-move"
        />
        <Button
          label={t('bulk.tag')}
          icon="pricetag-outline"
          variant="secondary"
          size="sm"
          disabled={disabled}
          onPress={() => setPanel(panel === 'tag' ? null : 'tag')}
          testID="bulk-tag"
        />
        <Button
          label={t('bulk.reset')}
          icon="refresh-outline"
          variant="secondary"
          size="sm"
          disabled={disabled}
          onPress={confirmReset}
          testID="bulk-reset"
        />
        <Button
          label={t('bulk.delete')}
          icon="trash-outline"
          variant="danger"
          size="sm"
          disabled={disabled}
          onPress={onDelete}
          testID="bulk-delete"
        />
      </View>

      {panel === 'move' && (
        <View style={styles.panel}>
          <Text variant="label" color="secondary">
            {t('bulk.moveTo')}
          </Text>
          {otherDecks.length === 0 ? (
            <Text variant="caption" color="muted" testID="bulk-no-deck">
              {t('bulk.noOtherDeck')}
            </Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.row}
            >
              {otherDecks.map((deck) => (
                <Chip
                  key={deck.id}
                  label={deck.name}
                  onPress={() => {
                    setPanel(null);
                    onMove(deck.id);
                  }}
                  testID={`bulk-move-to-${deck.id}`}
                />
              ))}
            </ScrollView>
          )}
        </View>
      )}

      {panel === 'tag' && (
        <View style={styles.panel}>
          <TextField
            value={tagName}
            onChangeText={setTagName}
            placeholder={t('bulk.tagPlaceholder')}
            autoCapitalize="none"
            autoFocus
            testID="bulk-tag-input"
          />
          <Button
            label={t('bulk.applyTag')}
            size="sm"
            disabled={!tagName.trim()}
            onPress={() => {
              onTag(tagName);
              setTagName('');
              setPanel(null);
            }}
            testID="bulk-tag-apply"
          />
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles((theme) => ({
  bar: { gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  panel: { gap: theme.spacing.xs },
}));
