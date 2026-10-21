import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components';
import { SpeakButton } from '@/features/tts/SpeakButton';
import { makeStyles } from '@/theme';

type Props = {
  prompt: string;
  answer: string;
  promptLang: string;
  answerLang: string;
  /** Shown under the answer once revealed (picture, transcription, example). */
  extras?: ReactNode;
  flipped: boolean;
  onFlip: () => void;
  hint: string;
};

/** Front: the prompt. Back: prompt, answer and example. Flips with a 3D rotation. */
export function FlipCard({
  prompt,
  answer,
  promptLang,
  answerLang,
  extras,
  flipped,
  onFlip,
  hint,
}: Props) {
  const styles = useStyles();
  const [rotation] = useState(() => new Animated.Value(flipped ? 1 : 0));

  useEffect(() => {
    Animated.timing(rotation, {
      toValue: flipped ? 1 : 0,
      duration: flipped ? 300 : 0,
      useNativeDriver: true,
    }).start();
  }, [flipped, rotation]);

  const frontRotate = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  return (
    <Pressable
      onPress={onFlip}
      disabled={flipped}
      accessibilityRole="button"
      accessibilityHint={flipped ? undefined : hint}
      style={styles.container}
      testID="flip-card"
    >
      <Animated.View
        style={[styles.face, { transform: [{ perspective: 1000 }, { rotateY: frontRotate }] }]}
        importantForAccessibility={flipped ? 'no-hide-descendants' : 'auto'}
      >
        <View style={styles.speak}>
          <SpeakButton text={prompt} language={promptLang} testID="speak-prompt" />
        </View>
        <Text variant="cardTerm" align="center" testID="card-front-term">
          {prompt}
        </Text>
        <Text variant="caption" color="muted" align="center">
          {hint}
        </Text>
      </Animated.View>

      {flipped && (
        <Animated.View
          style={[
            styles.face,
            StyleSheet.absoluteFill,
            { transform: [{ perspective: 1000 }, { rotateY: backRotate }] },
          ]}
          testID="card-back"
        >
          <Text variant="heading" color="secondary" align="center">
            {prompt}
          </Text>
          <View style={styles.divider} />
          <View style={styles.speak}>
            <SpeakButton text={answer} language={answerLang} testID="speak-answer" />
          </View>
          <Text variant="cardTerm" align="center" testID="card-back-translation">
            {answer}
          </Text>
          {extras}
        </Animated.View>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { flex: 1 },
  face: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radii.lg,
    backfaceVisibility: 'hidden',
  },
  speak: { position: 'absolute', top: theme.spacing.sm, right: theme.spacing.sm },
  divider: { height: 1, alignSelf: 'stretch', backgroundColor: theme.colors.divider },
}));
