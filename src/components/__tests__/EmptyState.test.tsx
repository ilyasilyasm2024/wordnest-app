import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils';

import { EmptyState } from '../EmptyState';

describe('EmptyState', () => {
  it('renders title and message', async () => {
    await renderWithProviders(<EmptyState icon="albums-outline" title="Empty" message="Nothing" />);
    expect(screen.getByText('Empty')).toBeOnTheScreen();
    expect(screen.getByText('Nothing')).toBeOnTheScreen();
  });

  it('renders an action button only when both label and handler are given', async () => {
    const onAction = jest.fn();
    await renderWithProviders(
      <EmptyState icon="add" title="Empty" actionLabel="Create" onAction={onAction} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Create' }));
    expect(onAction).toHaveBeenCalled();
  });

  it('hides the action when no handler is given', async () => {
    await renderWithProviders(<EmptyState icon="add" title="Empty" actionLabel="Create" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
