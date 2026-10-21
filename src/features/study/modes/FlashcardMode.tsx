import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text } from '@/components';
import { CardExtras } from '@/features/cards/components/CardExtras';
import { useSetting } from '@/features/settings/hooks';
import { speak, stopSpeaking } from '@/features/tts/speak';
import { SPEECH_RATES } from '@/lib/speechLanguage';
import { makeStyles } from '@/theme';

import { FlipCard } from '../components/FlipCard';
import { RatingButtons } from '../components/RatingButtons';
import { cardSides } from './sides';
import type { ModeProps } from './types';

/** Classic flashcards: reveal the answer, then rate yourself. */
export function FlashcardMode({
  card,
  direction,
  sourceLang,
  targetLang,
  intervals,
  hideIntervals,
  onRate,
}: ModeProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [flipped, setFlipped] = useState(false);
  const sides = cardSides(card, direction, { sourceLang, targetLang });
  const { value: autoPlay } = useSetting('ttsAutoPlay');
  const { value: rate } = useSetting('ttsRate');

  useEffect(() => {
    if (!autoPlay) return;
    speak(sides.prompt, sides.promptLang, { rate: SPEECH_RATES[rate] });
    return stopSpeaking;
    // Read the prompt once when the card appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id]);

  return (
    <>
      <FlipCard
        prompt={sides.prompt}
        answer={sides.answer}
        promptLang={sides.promptLang}
        answerLang={sides.answerLang}
        extras={<CardExtras card={card} />}
        flipped={flipped}
        onFlip={() => setFlipped(true)}
        hint={t('study.tapToReveal')}
      />
      {flipped ? (
        <View style={styles.answers}>
          <Text variant="label" color="secondary" align="center">
            {t('study.howWell')}
          </Text>
          <RatingButtons intervals={intervals} hideIntervals={hideIntervals} onRate={onRate} />
        </View>
      ) : (
        <Button
          label={t('study.showAnswer')}
          onPress={() => setFlipped(true)}
          fullWidth
          size="lg"
          testID="show-answer"
        />
      )}
    </>
  );
}

const useStyles = makeStyles((theme) => ({
  answers: { gap: theme.spacing.sm },
}));
