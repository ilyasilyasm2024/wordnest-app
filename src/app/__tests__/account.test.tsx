import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { getSupabase } from '@/features/account/client';
import { renderWithProviders } from '@/test-utils';
import { fakeSession, fakeSupabase } from '@/test-utils/fakeSupabase';

import SettingsScreen from '../(tabs)/settings';
import { openSection } from '@/test-utils/settings';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

const mockedGetSupabase = jest.mocked(getSupabase);

afterEach(() => {
  mockedGetSupabase.mockReturnValue(null);
  jest.restoreAllMocks();
});

describe('Settings — account', () => {
  it('is hidden in a build without cloud config (app stays offline-only)', async () => {
    await renderWithProviders(<SettingsScreen />);
    expect(screen.getByTestId('screen-settings')).toBeOnTheScreen();
    expect(screen.queryByTestId('account')).toBeNull();
  });

  it('signs in with a code sent by email', async () => {
    const fake = fakeSupabase();
    mockedGetSupabase.mockReturnValue(fake.client);
    await renderWithProviders(<SettingsScreen />);
    await openSection('account');
    await fireEvent.changeText(await screen.findByTestId('account-email-input'), 'me@example.com');
    await fireEvent.press(screen.getByTestId('account-send-code'));
    expect(await screen.findByTestId('account-code-sent')).toHaveTextContent(/me@example.com/);
    await fireEvent.changeText(screen.getByTestId('account-code-input'), '123456');
    await fireEvent.press(screen.getByTestId('account-verify'));
    expect(await screen.findByTestId('account-email')).toHaveTextContent(
      'Signed in as me@example.com',
    );
  });

  it('shows clear errors', async () => {
    const fake = fakeSupabase();
    mockedGetSupabase.mockReturnValue(fake.client);
    await renderWithProviders(<SettingsScreen />);
    await openSection('account');
    await fireEvent.press(await screen.findByTestId('account-send-code'));
    expect(await screen.findByTestId('account-error')).toHaveTextContent(
      'Please enter a valid email.',
    );
    fake.auth.signInWithOtp.mockRejectedValueOnce(new TypeError('Network request failed'));
    await fireEvent.changeText(screen.getByTestId('account-email-input'), 'me@example.com');
    await fireEvent.press(screen.getByTestId('account-send-code'));
    await waitFor(() =>
      expect(screen.getByTestId('account-error')).toHaveTextContent(/No connection/),
    );
  });

  it('signs out and deletes the account after confirmation', async () => {
    const fake = fakeSupabase(fakeSession('me@example.com'));
    mockedGetSupabase.mockReturnValue(fake.client);
    await renderWithProviders(<SettingsScreen />);
    await openSection('account');
    await fireEvent.press(await screen.findByTestId('account-sign-out'));
    expect(await screen.findByTestId('account-send-code')).toBeOnTheScreen();

    await act(async () => fake.emit(fakeSession('me@example.com')));
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await fireEvent.press(await screen.findByTestId('account-delete'));
    await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('delete_my_account'));
    expect(await screen.findByTestId('account-send-code')).toBeOnTheScreen();
  });
});
