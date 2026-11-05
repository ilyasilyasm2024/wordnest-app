import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { Button, Card, Icon, Text } from '@/components';
import { CardExtras } from '@/features/cards/components/CardExtras';
import { now } from '@/lib/time';
import { makeStyles } from '@/theme';

import { buildChoiceOptions, type ChoiceOption } from './choice';
import { toRating } from './rating';
import { cardSides } from './sides';
import type { ModeProps } from './types';

/** Multiple choice: pick the right translation among four. */
export function ChoiceMode({ card, direction, sourceLang, targetLang, pool, onRate }: ModeProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const langs = { sourceLang, targetLang };
  const sides = cardSides(card, direction, langs);
  const [options] = useState(() =>
    buildChoiceOptions(
      { id: card.id, text: sides.answer },
      pool.map((other) => ({ id: other.id, text: cardSides(other, direction, langs).answer })),
      Math.random,
    ),
  );
  const [shownAt] = useState(() => now());
  const [picked, setPicked] = useState<ChoiceOption | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  const pick = (option: ChoiceOption) => {
    if (!picked) setPicked(option);
  };

  const finish = () => {
    if (!picked) return;
    onRate(
      toRating({
        mode: 'choice',
        correct: picked.correct,
        timeMs: now().getTime() - shownAt.getTime(),
      }),
    );
  };

  const optionStyle = (option: ChoiceOption) => {
    if (!picked) return null;
    if (option.correct) return styles.correct;
    if (option.id === picked.id) return styles.wrong;
    return styles.faded;
  };
  const textColor = (option: ChoiceOption) => {
    if (picked && option.correct) return 'onSuccess' as const;
    if (picked && option.id === picked.id) return 'onDanger' as const;
    return 'primary' as const;
  };

  return (
    // Scrolls when the answer details (picture, example) don't fit under the options; once
    // answered it scrolls down so "Continue" is in view.
    <ScrollView
      ref={scroll}
      onContentSizeChange={() => {
        if (picked) scroll.current?.scrollToEnd({ animated: true });
      }}
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      testID="choice-scroll"
    >
      <Card style={styles.prompt}>
        <Text variant="caption" color="muted">
          {t('study.choice.prompt')}
        </Text>
        <Text variant="cardTerm" align="center" testID="choice-term">
          {sides.prompt}
        </Text>
      </Card>

      <View style={styles.options}>
        {options.map((option, index) => (
          <Pressable
            key={option.id}
            testID={`choice-option-${index}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: picked !== null, selected: picked?.id === option.id }}
            disabled={picked !== null}
            onPress={() => pick(option)}
            style={({ pressed }) => [styles.option, pressed && styles.pressed, optionStyle(option)]}
          >
            <Text
              variant="subheading"
              color={textColor(option)}
              style={styles.optionText}
              testID={`choice-option-${index}-text`}
            >
              {option.text}
            </Text>
            {picked && option.correct && <Icon name="checkmark-circle" color="onSuccess" />}
            {picked && !option.correct && option.id === picked.id && (
              <Icon name="close-circle" color="onDanger" />
            )}
          </Pressable>
        ))}
      </View>

      {picked && (
        <View style={styles.feedback}>
          <Text
            variant="subheading"
            color={picked.correct ? 'success' : 'danger'}
            align="center"
            testID="choice-feedback"
          >
            {picked.correct
              ? t('study.choice.correct')
              : t('study.choice.wrong', { answer: sides.answer })}
          </Text>
          <CardExtras card={card} compact />
          <Button
            label={t('study.choice.continue')}
            onPress={finish}
            fullWidth
            testID="choice-continue"
          />
        </View>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  scroll: { flex: 1 },
  content: { flexGrow: 1, gap: theme.spacing.md },
  prompt: { alignItems: 'center', paddingVertical: theme.spacing.xl },
  options: { gap: theme.spacing.sm, flexGrow: 1 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.lg,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  optionText: { flex: 1 },
  pressed: { backgroundColor: theme.colors.surfaceAlt },
  correct: { backgroundColor: theme.colors.success, borderColor: theme.colors.success },
  wrong: { backgroundColor: theme.colors.danger, borderColor: theme.colors.danger },
  faded: { opacity: 0.5 },
  feedback: { gap: theme.spacing.sm },
}));
