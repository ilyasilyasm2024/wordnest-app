import { Image, View } from 'react-native';

import { makeStyles } from '@/theme';

type Props = {
  uri: string;
  /** Smaller frame for feedback areas. */
  compact?: boolean;
  testID?: string;
};

/**
 * A card picture in a white frame with the app's border and radius. Every picture gets the same
 * frame size and is centred inside it without cropping or stretching ("contain"), so pictures of
 * any shape look consistent.
 */
export function CardImage({ uri, compact = false, testID }: Props) {
  const styles = useStyles();
  return (
    <View
      style={[styles.frame, compact && styles.compact]}
      testID={testID ? `${testID}-frame` : undefined}
    >
      <Image
        source={{ uri }}
        style={styles.image}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
        testID={testID}
      />
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  frame: {
    alignSelf: 'stretch',
    height: theme.sizes.imageFrame,
    padding: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.imageFrame,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  compact: { height: theme.sizes.imageFrameCompact },
  image: { width: '100%', height: '100%' },
}));
