import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';

import { renderWithProviders } from '@/test-utils';
import { themes } from '@/theme';

import SettingsScreen from '../(tabs)/settings';
import { openSection } from '@/test-utils/settings';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

describe('Settings — theme choice', () => {
  it('shows the three theme options with the current one selected', async () => {
    await renderWithProviders(<SettingsScreen />, { themePreference: 'system' });
    await openSection('appearance');
    expect(screen.getByTestId('theme-option-system')).toBeSelected();
    expect(screen.getByTestId('theme-option-light')).not.toBeSelected();
    expect(screen.getByTestId('theme-option-dark')).not.toBeSelected();
  });

  it('switches the whole app to dark when "Dark" is chosen', async () => {
    await renderWithProviders(<SettingsScreen />, { themePreference: 'light' });
    expect(screen.getByTestId('screen-settings')).toHaveStyle({
      backgroundColor: themes.light.colors.background,
    });

    await openSection('appearance');
    await fireEvent.press(screen.getByTestId('theme-option-dark'));

    expect(screen.getByTestId('theme-option-dark')).toBeSelected();
    expect(screen.getByTestId('screen-settings')).toHaveStyle({
      backgroundColor: themes.dark.colors.background,
    });
  });

  it('can go back to light', async () => {
    await renderWithProviders(<SettingsScreen />, { themePreference: 'dark' });
    await openSection('appearance');
    await fireEvent.press(screen.getByTestId('theme-option-light'));
    expect(screen.getByTestId('screen-settings')).toHaveStyle({
      backgroundColor: themes.light.colors.background,
    });
  });
});

describe('Settings — about', () => {
  it('shows the app name, logo and version', async () => {
    await renderWithProviders(<SettingsScreen />);
    await openSection('about');
    expect(screen.getByTestId('about-name')).toHaveTextContent('WordNest');
    expect(screen.getByTestId('about-logo')).toBeOnTheScreen();
    expect(screen.getByTestId('about-version')).toHaveTextContent(/^Version \d+\.\d+\.\d+$/);
  });
});

describe('Settings — privacy policy', () => {
  it('opens the public privacy policy page', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWithProviders(<SettingsScreen />);
    await openSection('about');
    await fireEvent.press(screen.getByTestId('about-privacy'));
    expect(openURL).toHaveBeenCalledWith('https://ilyasilyasm2024.github.io/wordnest-privacy/');
    openURL.mockRestore();
  });
});

describe('Settings — sections', () => {
  it('starts with every section closed, showing a short summary', async () => {
    await renderWithProviders(<SettingsScreen />, { themePreference: 'dark' });
    expect(screen.queryByTestId('theme-option-dark')).toBeNull();
    expect(screen.getByTestId('section-appearance-summary')).toHaveTextContent('Dark · System');
    expect(screen.getByTestId('section-study-summary')).toHaveTextContent(
      'Goal 20 answers · 20 new words per session',
    );
    expect(screen.getByTestId('section-reminder-summary')).toHaveTextContent('Off');
    expect(screen.getByTestId('section-word-notifications-summary')).toHaveTextContent('Off');
  });
});

describe('Settings — feedback', () => {
  it('opens an email to support with the app details', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWithProviders(<SettingsScreen />);
    await openSection('about');
    expect(screen.getByTestId('about-email')).toHaveTextContent('ilyas.qb.dev@gmail.com');
    await fireEvent.press(screen.getByTestId('about-feedback'));
    const url = openURL.mock.calls[0][0];
    expect(url).toMatch(/^mailto:ilyas\.qb\.dev@gmail\.com\?subject=WordNest%20feedback/);
    expect(decodeURIComponent(url)).toMatch(/WordNest \d+\.\d+\.\d+ · /);
    openURL.mockRestore();
  });

  it('shows the address when there is no email app', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderWithProviders(<SettingsScreen />);
    await openSection('about');
    await fireEvent.press(screen.getByTestId('about-feedback'));
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        'No email app found',
        expect.stringContaining('ilyas.qb.dev@gmail.com'),
      ),
    );
    openURL.mockRestore();
    alert.mockRestore();
  });

  it('opens the app page on Google Play to rate it', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWithProviders(<SettingsScreen />);
    await openSection('about');
    await fireEvent.press(screen.getByTestId('about-rate'));
    expect(openURL.mock.calls[0][0]).toMatch(/details\?id=com\.ilyasqb\.wordnest$/);
    openURL.mockRestore();
  });
});
