import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils';

import { CollapsibleCard } from '../CollapsibleCard';
import { Text } from '../Text';

describe('CollapsibleCard', () => {
  it('shows only the title and summary until opened, and closes again', async () => {
    await renderWithProviders(
      <CollapsibleCard section="demo" title="Reminders" icon="alarm-outline" summary="On · 19:00">
        <Text testID="inside">Details</Text>
      </CollapsibleCard>,
    );
    expect(screen.getByText('Reminders')).toBeOnTheScreen();
    expect(screen.getByTestId('section-demo-summary')).toHaveTextContent('On · 19:00');
    expect(screen.queryByTestId('inside')).toBeNull();
    expect(screen.getByTestId('section-demo')).toBeCollapsed();

    await fireEvent.press(screen.getByTestId('section-demo'));
    expect(screen.getByTestId('inside')).toBeOnTheScreen();
    expect(screen.getByTestId('section-demo')).toBeExpanded();

    await fireEvent.press(screen.getByTestId('section-demo'));
    expect(screen.queryByTestId('inside')).toBeNull();
  });

  it('can start open', async () => {
    await renderWithProviders(
      <CollapsibleCard section="demo" title="T" icon="alarm-outline" defaultOpen>
        <Text testID="inside">Details</Text>
      </CollapsibleCard>,
    );
    expect(screen.getByTestId('inside')).toBeOnTheScreen();
  });
});
