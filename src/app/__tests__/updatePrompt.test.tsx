import { fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { getSupabase } from '@/features/account/client';
import { getSetting } from '@/features/settings/repository';
import { UpdatePrompt } from '@/features/update/components/UpdatePrompt';
import { createTestDb, renderWithProviders } from '@/test-utils';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.1.0' } },
}));

const mockedGetSupabase = jest.mocked(getSupabase);

function serverSays(latest: string, min: string) {
  mockedGetSupabase.mockReturnValue({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { latest_version: latest, min_version: min },
            error: null,
          }),
        }),
      }),
    }),
  } as never);
}

afterEach(() => {
  mockedGetSupabase.mockReturnValue(null);
  jest.restoreAllMocks();
});

describe('Update prompt', () => {
  it('nothing without cloud or when up to date', async () => {
    await renderWithProviders(<UpdatePrompt />);
    expect(screen.queryByTestId('update-title')).toBeNull();
    serverSays('1.1.0', '1.0.0');
    await renderWithProviders(<UpdatePrompt />);
    expect(screen.queryByTestId('update-title')).toBeNull();
  });

  it('optional update: Update opens Google Play, Later silences this version', async () => {
    serverSays('1.2.0', '1.0.0');
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const db = createTestDb();
    await renderWithProviders(<UpdatePrompt />, { db });
    expect(await screen.findByTestId('update-title')).toHaveTextContent('Update available');
    await fireEvent.press(screen.getByTestId('update-now'));
    expect(openURL.mock.calls[0][0]).toMatch(/details\?id=com\.ilyasqb\.wordnest$/);
    await fireEvent.press(screen.getByTestId('update-later'));
    expect(screen.queryByTestId('update-title')).toBeNull();
    expect(getSetting(db, 'updateDismissedVersion')).toBe('1.2.0');
  });

  it('required update: no Later button', async () => {
    serverSays('1.3.0', '1.2.0');
    await renderWithProviders(<UpdatePrompt />);
    expect(await screen.findByTestId('update-title')).toHaveTextContent('Update required');
    expect(screen.queryByTestId('update-later')).toBeNull();
    expect(screen.getByTestId('update-now')).toBeOnTheScreen();
  });
});
