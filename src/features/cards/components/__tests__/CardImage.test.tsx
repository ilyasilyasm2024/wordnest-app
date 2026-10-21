import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { renderWithProviders } from '@/test-utils';
import { themes } from '@/theme';

import { CardImage } from '../CardImage';

describe('CardImage', () => {
  it('shows any picture whole and centred in the same white, bordered frame', async () => {
    await renderWithProviders(<CardImage uri="file:///a.jpg" testID="pic" />);
    const frame = StyleSheet.flatten(screen.getByTestId('pic-frame').props.style);
    expect(frame).toMatchObject({
      height: themes.light.sizes.imageFrame,
      backgroundColor: themes.light.colors.imageFrame,
      borderWidth: 1,
      borderColor: themes.light.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    });
    expect(screen.getByTestId('pic').props.resizeMode).toBe('contain');
  });

  it('a smaller frame for feedback areas', async () => {
    await renderWithProviders(<CardImage uri="file:///a.jpg" compact testID="pic" />);
    expect(StyleSheet.flatten(screen.getByTestId('pic-frame').props.style).height).toBe(
      themes.light.sizes.imageFrameCompact,
    );
  });
});
