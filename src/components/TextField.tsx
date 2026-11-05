import { useState, type Ref } from 'react';
import { TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

import { Text } from './Text';

type Props = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label?: string;
  error?: string;
  /** Non-blocking hint shown under the field (e.g. a duplicate warning). */
  warning?: string;
  ref?: Ref<TextInputInstance>;
};

export function TextField({
  label,
  error,
  warning,
  testID,
  onFocus,
  onBlur,
  ...inputProps
}: Props) {
  const theme = useTheme();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.container}>
      {label && (
        <Text variant="label" color="secondary">
          {label}
        </Text>
      )}
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        placeholderTextColor={theme.colors.text.muted}
        selectionColor={theme.colors.primary}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[styles.input, focused && styles.focused, error ? styles.invalid : null]}
        {...inputProps}
      />
      {error && (
        <Text variant="caption" color="danger" testID={testID ? `${testID}-error` : undefined}>
          {error}
        </Text>
      )}
      {!error && warning && (
        <Text variant="caption" color="warning" testID={testID ? `${testID}-warning` : undefined}>
          {warning}
        </Text>
      )}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { gap: theme.spacing.xs, alignSelf: 'stretch' },
  input: {
    ...theme.typography.body,
    color: theme.colors.text.primary,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  focused: { borderColor: theme.colors.primary },
  invalid: { borderColor: theme.colors.danger },
}));
