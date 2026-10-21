import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils';

import { TextField } from '../TextField';

describe('TextField', () => {
  it('shows its label and forwards typed text', async () => {
    const onChangeText = jest.fn();
    await renderWithProviders(
      <TextField label="Word" testID="word" value="" onChangeText={onChangeText} />,
    );
    expect(screen.getByText('Word')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('word'), 'apple');
    expect(onChangeText).toHaveBeenCalledWith('apple');
  });

  it('shows an error message when given one', async () => {
    await renderWithProviders(<TextField label="Word" testID="word" error="Required" />);
    expect(screen.getByTestId('word-error')).toHaveTextContent('Required');
  });

  it('shows no error by default', async () => {
    await renderWithProviders(<TextField label="Word" testID="word" />);
    expect(screen.queryByTestId('word-error')).toBeNull();
  });
});
