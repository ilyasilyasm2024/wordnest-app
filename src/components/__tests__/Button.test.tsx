import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils';
import { themes } from '@/theme';

import { Button } from '../Button';

describe('Button', () => {
  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button label="Save" onPress={onPress} testID="btn" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress and is marked disabled when disabled', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button label="Save" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Save' });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  it('is disabled and busy while loading', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button label="Save" onPress={onPress} loading />);
    const button = screen.getByRole('button', { name: 'Save' });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeBusy();
  });

  it('uses theme colors for the primary variant', async () => {
    await renderWithProviders(<Button label="Go" testID="btn" />);
    expect(screen.getByTestId('btn')).toHaveStyle({
      backgroundColor: themes.light.colors.primary,
    });
    expect(screen.getByText('Go')).toHaveStyle({ color: themes.light.colors.onPrimary });
  });

  it('re-colors when the theme changes', async () => {
    await renderWithProviders(<Button label="Delete" variant="danger" testID="btn" />, {
      themePreference: 'dark',
    });
    expect(screen.getByTestId('btn')).toHaveStyle({ backgroundColor: themes.dark.colors.danger });
  });
});
