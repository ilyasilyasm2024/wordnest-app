import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils';

import { Snackbar } from '../Snackbar';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('Snackbar', () => {
  it('hides itself after the duration', async () => {
    const onHide = jest.fn();
    await renderWithProviders(<Snackbar message="Deleted" onHide={onHide} duration={1000} />);
    expect(screen.getByText('Deleted')).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(999));
    expect(onHide).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(1));
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('runs the action and hides', async () => {
    const onHide = jest.fn();
    const onAction = jest.fn();
    await renderWithProviders(
      <Snackbar
        message="Deleted"
        actionLabel="Undo"
        onAction={onAction}
        onHide={onHide}
        testID="snack"
      />,
    );
    await fireEvent.press(screen.getByTestId('snack-action'));
    expect(onAction).toHaveBeenCalled();
    expect(onHide).toHaveBeenCalled();
  });

  it('does not restart its timer when re-rendered with a new onHide', async () => {
    const first = jest.fn();
    const { rerender } = await renderWithProviders(
      <Snackbar message="Hi" onHide={first} duration={1000} />,
    );
    await act(async () => jest.advanceTimersByTime(600));
    await rerender(<Snackbar message="Hi" onHide={jest.fn()} duration={1000} />);
    await act(async () => jest.advanceTimersByTime(400));
    expect(first).toHaveBeenCalledTimes(1);
  });
});
