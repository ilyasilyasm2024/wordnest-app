import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Chip, Icon, Text, TextField } from '@/components';
import { normalizeForCompare } from '@/lib/text';
import { makeStyles } from '@/theme';

import { cleanTagName } from '../repository';

type Props = {
  value: readonly string[];
  onChange: (tags: string[]) => void;
  /** Existing tag names, offered as suggestions while typing. */
  suggestions: readonly string[];
};

const MAX_SUGGESTIONS = 6;

/** Selected tags as removable pills + an input with autocomplete (Enter or comma adds). */
export function TagInput({ value, onChange, suggestions }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [draft, setDraft] = useState('');
  const has = (name: string) =>
    value.some((tag) => normalizeForCompare(tag) === normalizeForCompare(name));

  const add = (raw: string) => {
    const name = cleanTagName(raw);
    if (name && !has(name)) {
      // Reuse the existing spelling when the tag already exists.
      const existing = suggestions.find(
        (s) => normalizeForCompare(s) === normalizeForCompare(name),
      );
      onChange([...value, existing ?? name]);
    }
    setDraft('');
  };

  const onChangeText = (text: string) => {
    if (text.includes(',')) {
      text.split(',').slice(0, -1).forEach(add);
      setDraft(text.split(',').at(-1) ?? '');
      return;
    }
    setDraft(text);
  };

  const query = normalizeForCompare(draft);
  const matches = suggestions
    .filter((name) => !has(name))
    .filter((name) => !query || normalizeForCompare(name).startsWith(query))
    .slice(0, MAX_SUGGESTIONS);

  return (
    <View style={styles.container}>
      <Text variant="label" color="secondary">
        {t('tags.label')}
      </Text>
      {value.length > 0 && (
        <View style={styles.row}>
          {value.map((name) => (
            <Pressable
              key={name}
              onPress={() => onChange(value.filter((tag) => tag !== name))}
              accessibilityRole="button"
              accessibilityLabel={t('tags.remove', { name })}
              style={styles.pill}
              testID={`tag-chip-${name}`}
            >
              <Text variant="label" color="onPrimary">
                {name}
              </Text>
              <Icon name="close" size="sm" color="onPrimary" />
            </Pressable>
          ))}
        </View>
      )}
      <TextField
        value={draft}
        onChangeText={onChangeText}
        onSubmitEditing={() => add(draft)}
        placeholder={t('tags.placeholder')}
        autoCapitalize="none"
        returnKeyType="done"
        submitBehavior="submit"
        testID="tag-input"
      />
      {matches.length > 0 && (
        <View style={styles.row}>
          {matches.map((name) => (
            <Chip
              key={name}
              label={`+ ${name}`}
              onPress={() => add(name)}
              testID={`tag-suggestion-${name}`}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { gap: theme.spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary,
  },
}));
