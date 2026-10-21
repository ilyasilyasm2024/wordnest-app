import { View } from 'react-native';

import { makeStyles, useTheme, type Theme } from '@/theme';

/** A thin horizontal line between content. */
export function Divider() {
  const styles = useStyles();
  return <View style={styles.divider} />;
}

/** Empty space from the spacing scale. */
export function Spacer({ size = 'md' }: { size?: keyof Theme['spacing'] }) {
  const theme = useTheme();
  return <View style={{ height: theme.spacing[size], width: theme.spacing[size] }} />;
}

const useStyles = makeStyles((theme) => ({
  divider: {
    height: 1,
    alignSelf: 'stretch',
    backgroundColor: theme.colors.divider,
  },
}));
