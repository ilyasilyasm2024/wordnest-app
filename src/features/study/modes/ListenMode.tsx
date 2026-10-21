import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Icon, Text } from '@/components';
import { useSetting } from '@/features/settings/hooks';
import { speak, stopSpeaking } from '@/features/tts/speak';
import { SLOW_REPLAY_RATE, SPEECH_RATES } from '@/lib/speechLanguage';
import { now } from '@/lib/time';
import { makeStyles } from '@/theme';

import { CardExtras } from '@/features/cards/components/CardExtras';

import { TypeAnswer } from '../components/TypeAnswer';
import { toRating } from './rating';
import type { ModeProps } from './types';

/** Listening (dictation): hear the word, type what you heard. Slow replay counts as a hint. */
export function ListenMode({ card, sourceLang, onRate }: ModeProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const { value: rate } = useSetting('ttsRate');
  const [shownAt] = useState(() => now());
  const [usedSlow, setUsedSlow] = useState(false);

  const play = (speed: number) => speak(card.term, sourceLang, { rate: speed });

  useEffect(() => {
    speak(card.term, sourceLang, { rate: SPEECH_RATES[rate] });
    return stopSpeaking;
    // Play once when the card appears; later rate changes don't replay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id]);

  return (
    <>
      <Card style={styles.prompt}>
        <Icon name="ear-outline" size="xl" color="brand" />
        <Text variant="caption" color="muted">
          {t('study.listen.prompt')}
        </Text>
        <View style={styles.replays}>
          <Button
            label={t('study.listen.replay')}
            icon="volume-high-outline"
            variant="secondary"
            onPress={() => play(SPEECH_RATES[rate])}
            testID="listen-replay"
          />
          <Button
            label={t('study.listen.slow')}
            icon="play-back-outline"
            variant="secondary"
            onPress={() => {
              setUsedSlow(true);
              play(SLOW_REPLAY_RATE);
            }}
            testID="listen-slow"
          />
        </View>
      </Card>
      <TypeAnswer
        expected={card.term}
        testIDPrefix="listen"
        revealed={<CardExtras card={card} compact />}
        onFinish={({ verdict, usedHint }) =>
          onRate(
            toRating({
              mode: 'listen',
              correct: verdict !== 'wrong',
              almost: verdict === 'almost',
              usedHint: usedHint || usedSlow,
              timeMs: now().getTime() - shownAt.getTime(),
            }),
          )
        }
      />
    </>
  );
}

const useStyles = makeStyles((theme) => ({
  prompt: { alignItems: 'center', gap: theme.spacing.md, paddingVertical: theme.spacing.xl },
  replays: { flexDirection: 'row', gap: theme.spacing.sm },
}));
