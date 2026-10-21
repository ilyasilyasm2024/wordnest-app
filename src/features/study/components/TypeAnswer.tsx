import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View } from 'react-native';

import { Button, Text, TextField } from '@/components';
import { makeStyles } from '@/theme';

import { checkAnswer, nextHint, type Verdict } from '../modes/checkAnswer';
import { AnswerDiff } from './AnswerDiff';

export type TypedResult = { verdict: Verdict; usedHint: boolean };

type Props = {
  expected: string;
  /** testID prefix: "write" → write-input, write-check… */
  testIDPrefix: string;
  onFinish: (result: TypedResult) => void;
  /** Shown with the feedback once checked (picture, transcription, example). */
  revealed?: ReactNode;
};

/** Text input with Hint / Check, tolerant checking, feedback with spelling diff, and Continue. */
export function TypeAnswer({ expected, testIDPrefix: id, onFinish, revealed }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [input, setInput] = useState('');
  const [usedHint, setUsedHint] = useState(false);
  const [result, setResult] = useState<{ verdict: Verdict; matched: string } | null>(null);

  const check = () => {
    if (result || !input.trim()) return;
    Keyboard.dismiss();
    setResult(checkAnswer(input, expected));
  };

  const hint = () => {
    setInput(nextHint(input, expected));
    setUsedHint(true);
  };

  const feedback =
    result?.verdict === 'correct'
      ? t('study.write.correct')
      : result?.verdict === 'almost'
        ? t('study.write.almost', { answer: result.matched })
        : t('study.write.wrong', { answer: expected });

  return (
    <>
      <TextField
        value={input}
        onChangeText={setInput}
        placeholder={t('study.write.placeholder')}
        editable={!result}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={check}
        testID={`${id}-input`}
      />

      {result ? (
        <View style={styles.feedback}>
          <Text
            variant="subheading"
            align="center"
            color={
              result.verdict === 'correct'
                ? 'success'
                : result.verdict === 'almost'
                  ? 'warning'
                  : 'danger'
            }
            testID={`${id}-feedback`}
          >
            {feedback}
          </Text>
          {result.verdict !== 'correct' && (
            <>
              <AnswerDiff input={input} expected={result.matched} testID={`${id}-diff`} />
              <Text variant="caption" color="secondary" align="center" testID={`${id}-you-wrote`}>
                {t('study.write.youWrote', { answer: input })}
              </Text>
            </>
          )}
          {revealed}
          <Button
            label={t('study.write.continue')}
            onPress={() => onFinish({ verdict: result.verdict, usedHint })}
            fullWidth
            testID={`${id}-continue`}
          />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button
            label={t('study.write.hint')}
            icon="bulb-outline"
            variant="secondary"
            onPress={hint}
            testID={`${id}-hint`}
          />
          <View style={styles.grow}>
            <Button
              label={t('study.write.check')}
              onPress={check}
              disabled={!input.trim()}
              fullWidth
              testID={`${id}-check`}
            />
          </View>
        </View>
      )}
    </>
  );
}

const useStyles = makeStyles((theme) => ({
  actions: { flexDirection: 'row', gap: theme.spacing.sm },
  grow: { flex: 1 },
  feedback: { gap: theme.spacing.sm },
}));
