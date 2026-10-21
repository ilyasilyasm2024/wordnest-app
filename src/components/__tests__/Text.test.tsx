import { screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils';
import { themes } from '@/theme';

import { Text } from '../Text';

describe('Text', () => {
  it('uses the body variant and primary text color by default', async () => {
    await renderWithProviders(<Text>hello</Text>);
    expect(screen.getByText('hello')).toHaveStyle({
      fontSize: themes.light.typography.body.fontSize,
      color: themes.light.colors.text.primary,
    });
  });

  it('maps variant and color props to theme tokens', async () => {
    await renderWithProviders(
      <Text variant="title" color="danger">
        oops
      </Text>,
    );
    expect(screen.getByText('oops')).toHaveStyle({
      fontSize: themes.light.typography.title.fontSize,
      color: themes.light.colors.danger,
    });
  });

  it('takes its colors from the active theme', async () => {
    await renderWithProviders(<Text color="secondary">night</Text>, { themePreference: 'dark' });
    expect(screen.getByText('night')).toHaveStyle({ color: themes.dark.colors.text.secondary });
  });
});
