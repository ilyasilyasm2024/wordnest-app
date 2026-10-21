import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { Button, Card, EmptyState, IconButton, Screen, Text, TextField } from '@/components';
import { ColorPicker } from '@/features/decks/components/ColorPicker';
import { deckColor } from '@/features/decks/color';
import { useTagActions, useTags } from '@/features/tags/hooks';
import type { TagWithCount } from '@/features/tags/repository';
import { makeStyles, useTheme } from '@/theme';

/** Manage tags: rename, color, delete (words keep existing). */
export default function TagsScreen() {
  const { t } = useTranslation();
  const tags = useTags();

  return (
    <Screen scroll edges={['bottom']} testID="screen-tags">
      {tags.length === 0 ? (
        <EmptyState
          icon="pricetags-outline"
          title={t('tags.emptyTitle')}
          message={t('tags.emptyMessage')}
          testID="tags-empty"
        />
      ) : (
        tags.map((tag) => <TagRow key={tag.id} tag={tag} />)
      )}
    </Screen>
  );
}

function TagRow({ tag }: { tag: TagWithCount }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles();
  const actions = useTagActions();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(tag.name);
  const [error, setError] = useState<string | undefined>();

  const save = () => {
    const result = actions.rename(tag.id, name);
    if (result.status === 'renamed') {
      setEditing(false);
      setError(undefined);
    } else {
      setError(result.status === 'duplicate' ? t('tags.duplicate') : t('tags.empty'));
    }
  };

  const confirmDelete = () =>
    Alert.alert(t('tags.deleteConfirmTitle'), t('tags.deleteConfirmMessage', { name: tag.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => actions.remove(tag.id) },
    ]);

  return (
    <Card testID={`tag-row-${tag.name}`}>
      {editing ? (
        <View style={styles.edit}>
          <TextField
            value={name}
            onChangeText={setName}
            error={error}
            autoFocus
            autoCapitalize="none"
            onSubmitEditing={save}
            testID={`tag-name-input-${tag.name}`}
          />
          <ColorPicker value={tag.color} onChange={(color) => actions.setColor(tag.id, color)} />
          <View style={styles.actions}>
            <Button
              label={t('tags.save')}
              size="sm"
              onPress={save}
              testID={`tag-save-${tag.name}`}
            />
            <Button
              label={t('tags.delete')}
              size="sm"
              variant="danger"
              icon="trash-outline"
              onPress={confirmDelete}
              testID={`tag-delete-${tag.name}`}
            />
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          <View style={[styles.dot, { backgroundColor: deckColor(theme, tag.color) }]} />
          <View style={styles.text}>
            <Text variant="subheading">#{tag.name}</Text>
            <Text variant="caption" color="muted" testID={`tag-count-${tag.name}`}>
              {t('tags.wordCount', { count: tag.cardCount })}
            </Text>
          </View>
          <IconButton
            icon="create-outline"
            accessibilityLabel={t('tags.rename')}
            onPress={() => setEditing(true)}
            testID={`tag-edit-${tag.name}`}
          />
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  dot: { width: 14, height: 14, borderRadius: theme.radii.full },
  text: { flex: 1 },
  edit: { gap: theme.spacing.sm },
  actions: { flexDirection: 'row', gap: theme.spacing.sm },
}));
