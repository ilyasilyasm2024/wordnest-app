import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputInstance } from 'react-native';

import { Button, Text, TextField } from '@/components';
import { AiCardHelper } from '@/features/ai/components/AiCardHelper';
import { SpeakButton } from '@/features/tts/SpeakButton';
import { makeStyles } from '@/theme';

import { TagInput } from '@/features/tags/components/TagInput';
import { useTags } from '@/features/tags/hooks';

import { useCardActions } from '../hooks';
import { PicturePicker } from './PicturePicker';
import {
  CARD_LONG_TEXT_MAX_LENGTH,
  CARD_TEXT_MAX_LENGTH,
  isValidCard,
  validateCardInput,
  type CardInput,
  type CardInputErrors,
} from '../validation';

const EMPTY: CardInput = {
  term: '',
  translation: '',
  transcription: '',
  example: '',
  exampleTranslation: '',
  notes: '',
  imageUri: null,
};

type Props = {
  deckId: string;
  sourceLang: string;
  targetLang: string;
  initial?: CardInput;
  /** Tag names the card starts with. */
  initialTags?: readonly string[];
  /** Set when editing, so the card does not count as its own duplicate. */
  editingCardId?: string;
  submitLabel: string;
  onSubmit: (input: CardInput, tags: string[]) => void;
  /** When given, shows "Save & add another": saves, clears the form (tags are kept) and stays. */
  onSubmitAndContinue?: (input: CardInput, tags: string[]) => void;
};

export function CardForm({
  deckId,
  sourceLang,
  targetLang,
  initial = EMPTY,
  initialTags = [],
  editingCardId,
  submitLabel,
  onSubmit,
  onSubmitAndContinue,
}: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const actions = useCardActions();
  const termRef = useRef<TextInputInstance>(null);
  const [input, setInput] = useState<CardInput>(initial);
  const [tags, setTags] = useState<string[]>([...initialTags]);
  const allTags = useTags();
  const [submitted, setSubmitted] = useState(false);
  const [lastAdded, setLastAdded] = useState<string | null>(null);

  const errors: CardInputErrors = submitted ? validateCardInput(input) : {};
  const duplicate = actions.findDuplicate(deckId, input.term, editingCardId);
  const update = (patch: Partial<CardInput>) => setInput((current) => ({ ...current, ...patch }));

  const fieldError = (
    error: CardInputErrors[keyof CardInputErrors],
    requiredKey?: string,
    max = requiredKey ? CARD_TEXT_MAX_LENGTH : CARD_LONG_TEXT_MAX_LENGTH,
  ) => {
    if (error === 'required' && requiredKey) return t(requiredKey);
    if (error === 'tooLong') return t('cards.errors.tooLong', { max });
    return undefined;
  };

  const trySubmit = (handler: (input: CardInput, tags: string[]) => void) => {
    setSubmitted(true);
    if (!isValidCard(validateCardInput(input))) return false;
    handler(input, tags);
    return true;
  };

  const submitAndContinue = () => {
    if (!onSubmitAndContinue) return;
    const saved = trySubmit(onSubmitAndContinue);
    if (saved) {
      setLastAdded(input.term.trim());
      setInput(EMPTY);
      setSubmitted(false);
      termRef.current?.focus();
    }
  };

  const language = (code: string) => t(`languages.${code}`, { defaultValue: code });

  return (
    <View style={styles.form}>
      {lastAdded && (
        <Text variant="bodySmall" color="success" testID="card-added-message">
          {t('cards.added', { term: lastAdded })}
        </Text>
      )}
      <View style={styles.termRow}>
        <View style={styles.grow}>
          <TextField
            ref={termRef}
            label={t('cards.termIn', { language: language(sourceLang) })}
            placeholder={t('cards.termPlaceholder')}
            value={input.term}
            onChangeText={(term) => update({ term })}
            error={fieldError(errors.term, 'cards.errors.termRequired')}
            warning={duplicate ? t('cards.duplicateWarning') : undefined}
            autoFocus={!initial.term}
            autoCapitalize="none"
            testID="card-term-input"
          />
        </View>
        <SpeakButton text={input.term} language={sourceLang} testID="card-speak-term" />
      </View>
      <AiCardHelper
        term={input.term}
        translation={input.translation}
        sourceLang={sourceLang}
        targetLang={targetLang}
        onUse={update}
      />
      <TextField
        label={t('cards.transcription')}
        placeholder={t('cards.transcriptionPlaceholder')}
        value={input.transcription ?? ''}
        onChangeText={(transcription) => update({ transcription })}
        error={fieldError(errors.transcription, undefined, CARD_TEXT_MAX_LENGTH)}
        autoCapitalize="none"
        autoCorrect={false}
        testID="card-transcription-input"
      />
      <TextField
        label={t('cards.translationIn', { language: language(targetLang) })}
        value={input.translation}
        onChangeText={(translation) => update({ translation })}
        error={fieldError(errors.translation, 'cards.errors.translationRequired')}
        autoCapitalize="none"
        testID="card-translation-input"
      />
      <TextField
        label={t('cards.example')}
        value={input.example ?? ''}
        onChangeText={(example) => update({ example })}
        error={fieldError(errors.example)}
        multiline
        testID="card-example-input"
      />
      <TextField
        label={t('cards.exampleTranslation')}
        value={input.exampleTranslation ?? ''}
        onChangeText={(exampleTranslation) => update({ exampleTranslation })}
        error={fieldError(errors.exampleTranslation)}
        multiline
        testID="card-example-translation-input"
      />
      <TextField
        label={t('cards.notes')}
        value={input.notes ?? ''}
        onChangeText={(notes) => update({ notes })}
        error={fieldError(errors.notes)}
        multiline
        testID="card-notes-input"
      />
      <TagInput value={tags} onChange={setTags} suggestions={allTags.map((tag) => tag.name)} />
      <PicturePicker
        value={input.imageUri}
        onChange={(imageUri) => update({ imageUri })}
        searchTerm={input.term}
      />
      <View style={styles.actions}>
        {onSubmitAndContinue && (
          <Button
            label={t('cards.saveAndAddAnother')}
            onPress={submitAndContinue}
            fullWidth
            testID="card-save-continue"
          />
        )}
        <Button
          label={submitLabel}
          variant={onSubmitAndContinue ? 'secondary' : 'primary'}
          onPress={() => trySubmit(onSubmit)}
          fullWidth
          testID="card-save"
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  form: { gap: theme.spacing.lg },
  actions: { gap: theme.spacing.sm },
  termRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  grow: { flex: 1 },
}));
