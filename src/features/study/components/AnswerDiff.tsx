import { Text as RNText } from 'react-native';

import { Text } from '@/components';
import { makeStyles } from '@/theme';

import { diffAgainst } from '../modes/checkAnswer';

type Props = { input: string; expected: string; testID?: string };

/** The expected answer with the letters the user missed highlighted. */
export function AnswerDiff({ input, expected, testID }: Props) {
  const styles = useStyles();
  return (
    <Text variant="heading" align="center" testID={testID}>
      {diffAgainst(input, expected).map((segment, index) => (
        <RNText key={index} style={segment.ok ? styles.ok : styles.missed}>
          {segment.text}
        </RNText>
      ))}
    </Text>
  );
}

const useStyles = makeStyles((theme) => ({
  ok: { color: theme.colors.success },
  missed: { color: theme.colors.danger, textDecorationLine: 'underline' },
}));
