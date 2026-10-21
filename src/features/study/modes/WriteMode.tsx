import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Card, Text } from '@/components';
import { now } from '@/lib/time';
import { makeStyles } from '@/theme';

import { CardExtras } from '@/features/cards/components/CardExtras';

import { TypeAnswer } from '../components/TypeAnswer';
import { toRating } from './rating';
import { cardSides } from './sides';
import type { ModeProps } from './types';

/**
 * Write: see the translation, type the word (reverse: see the word, type the translation).
 * Small typos and accents count as "almost".
 */
export function WriteMode({ card, direction, sourceLang, targetLang, onRate }: ModeProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [shownAt] = useState(() => now());
  const sides = cardSides(card, direction, { sourceLang, targetLang }, 'production');

  return (
    <>
      <Card style={styles.prompt}>
        <Text variant="caption" color="muted">
          {sides.answerIsTerm ? t('study.write.prompt') : t('study.write.promptTranslation')}
        </Text>
        <Text variant="cardTerm" align="center" testID="write-prompt">
          {sides.prompt}
        </Text>
      </Card>
      <TypeAnswer
        expected={sides.answer}
        testIDPrefix="write"
        revealed={<CardExtras card={card} compact />}
        onFinish={({ verdict, usedHint }) =>
          onRate(
            toRating({
              mode: 'write',
              correct: verdict !== 'wrong',
              almost: verdict === 'almost',
              usedHint,
              timeMs: now().getTime() - shownAt.getTime(),
            }),
          )
        }
      />
    </>
  );
}

const useStyles = makeStyles((theme) => ({
  prompt: { alignItems: 'center', paddingVertical: theme.spacing.xl },
}));
