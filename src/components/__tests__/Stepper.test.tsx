import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils';

import { Stepper } from '../Stepper';

describe('Stepper', () => {
  it('moves by its step and stays within bounds', async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <Stepper label="Goal" value={8} min={5} max={10} step={5} onChange={onChange} testID="s" />,
    );
    await fireEvent.press(screen.getByTestId('s-plus'));
    expect(onChange).toHaveBeenLastCalledWith(10);
    await fireEvent.press(screen.getByTestId('s-minus'));
    expect(onChange).toHaveBeenLastCalledWith(5);
  });

  it('moves by one by default and disables at the limits', async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <Stepper label="N" value={1} min={1} max={3} onChange={onChange} testID="s" />,
    );
    expect(screen.getByTestId('s-minus')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('s-plus'));
    expect(onChange).toHaveBeenLastCalledWith(2);
  });
});
