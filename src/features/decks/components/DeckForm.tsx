import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Chip, Text, TextField } from '@/components';
import { STUDY_DIRECTIONS } from '@/db/schema';
import { makeStyles } from '@/theme';

import {
  DECK_NAME_MAX_LENGTH,
  isValid,
  validateDeckInput,
  type DeckInput,
  type DeckInputErrors,
} from '../validation';
import { ColorPicker } from './ColorPicker';
import { LanguagePicker } from './LanguagePicker';

type Props = {
  initial: DeckInput;
  submitLabel: string;
  onSubmit: (input: DeckInput) => void;
  /** Extra fields shown above the submit button (e.g. "fill with AI" on a new deck). */
  children?: ReactNode;
};

export function DeckForm({ initial, submitLabel, onSubmit, children }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [input, setInput] = useState<DeckInput>(initial);
  const [submitted, setSubmitted] = useState(false);

  // Errors appear after the first submit attempt, then update live.
  const errors: DeckInputErrors = submitted ? validateDeckInput(input) : {};
  const update = (patch: Partial<DeckInput>) => setInput((current) => ({ ...current, ...patch }));

  const submit = () => {
    setSubmitted(true);
    if (isValid(validateDeckInput(input))) onSubmit(input);
  };

  const nameError =
    errors.name === 'required'
      ? t('decks.errors.nameRequired')
      : errors.name === 'tooLong'
        ? t('decks.errors.nameTooLong', { max: DECK_NAME_MAX_LENGTH })
        : undefined;

  return (
    <View style={styles.form}>
      <TextField
        label={t('decks.name')}
        placeholder={t('decks.namePlaceholder')}
        value={input.name}
        onChangeText={(name) => update({ name })}
        error={nameError}
        autoFocus={!initial.name}
        returnKeyType="done"
        testID="deck-name-input"
      />
      <TextField
        label={t('decks.description')}
        value={input.description ?? ''}
        onChangeText={(description) => update({ description })}
        multiline
        testID="deck-description-input"
      />

      <View style={styles.field}>
        <Text variant="label" color="secondary">
          {t('decks.sourceLang')}
        </Text>
        <LanguagePicker
          value={input.sourceLang}
          onChange={(sourceLang) => update({ sourceLang })}
          testIDPrefix="source-lang"
        />
      </View>

      <View style={styles.field}>
        <Text variant="label" color="secondary">
          {t('decks.targetLang')}
        </Text>
        <LanguagePicker
          value={input.targetLang}
          onChange={(targetLang) => update({ targetLang })}
          testIDPrefix="target-lang"
        />
        {errors.targetLang && (
          <Text variant="caption" color="danger" testID="deck-lang-error">
            {t('decks.errors.sameAsSource')}
          </Text>
        )}
      </View>

      <View style={styles.field}>
        <Text variant="label" color="secondary">
          {t('decks.direction')}
        </Text>
        <View style={styles.chips}>
          {STUDY_DIRECTIONS.map((direction) => {
            const source = t(`languages.${input.sourceLang}`, { defaultValue: input.sourceLang });
            const target = t(`languages.${input.targetLang}`, { defaultValue: input.targetLang });
            const label =
              direction === 'both'
                ? t('decks.directionBoth')
                : direction === 'forward'
                  ? t('decks.languagePair', { source, target })
                  : t('decks.languagePair', { source: target, target: source });
            return (
              <Chip
                key={direction}
                label={label}
                selected={(input.studyDirection ?? 'forward') === direction}
                onPress={() => update({ studyDirection: direction })}
                testID={`deck-direction-${direction}`}
              />
            );
          })}
        </View>
        <Text variant="caption" color="muted">
          {t('decks.directionHint')}
        </Text>
      </View>

      <View style={styles.field}>
        <Text variant="label" color="secondary">
          {t('decks.color')}
        </Text>
        <ColorPicker value={input.color} onChange={(color) => update({ color })} />
      </View>

      {children}

      <Button label={submitLabel} onPress={submit} fullWidth testID="deck-save" />
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  form: { gap: theme.spacing.lg },
  field: { gap: theme.spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
}));
