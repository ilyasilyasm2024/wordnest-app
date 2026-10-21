import { View } from 'react-native';

import { Text } from '@/components';
import type { Card } from '@/db/schema';
import { makeStyles } from '@/theme';

import { CardImage } from './CardImage';

type Props = {
  card: Pick<Card, 'imageUri' | 'transcription' | 'example' | 'exampleTranslation'>;
  /** Smaller picture for feedback areas. */
  compact?: boolean;
};

/** Picture, transcription and example of a card — shown once the answer is revealed. */
export function CardExtras({ card, compact = false }: Props) {
  const styles = useStyles();
  const hasContent = card.imageUri || card.transcription || card.example;
  if (!hasContent) return null;
  return (
    <View style={styles.container} testID="card-extras">
      {card.imageUri ? (
        <CardImage uri={card.imageUri} compact={compact} testID="card-extras-image" />
      ) : null}
      {card.transcription ? (
        <Text variant="bodySmall" color="muted" align="center" testID="card-extras-transcription">
          {card.transcription}
        </Text>
      ) : null}
      {card.example ? (
        <Text variant="body" color="secondary" align="center" testID="card-extras-example">
          {card.example}
        </Text>
      ) : null}
      {card.example && card.exampleTranslation ? (
        <Text
          variant="caption"
          color="muted"
          align="center"
          testID="card-extras-example-translation"
        >
          {card.exampleTranslation}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { alignItems: 'center', gap: theme.spacing.xs, alignSelf: 'stretch' },
}));
