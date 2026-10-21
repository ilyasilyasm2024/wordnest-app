import { act, render, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import {
  AppThemeProvider,
  useTheme,
  useThemePreference,
  type ThemePreference,
} from '../ThemeProvider';
import { useSystemColorScheme } from '../useSystemColorScheme';

jest.mock('../useSystemColorScheme', () => ({ useSystemColorScheme: jest.fn(() => 'light') }));
const mockedSystemScheme = jest.mocked(useSystemColorScheme);

function wrapperWith(initialPreference?: ThemePreference) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <AppThemeProvider initialPreference={initialPreference}>{children}</AppThemeProvider>;
  };
}

describe('AppThemeProvider', () => {
  beforeEach(() => mockedSystemScheme.mockReturnValue('light'));

  it('follows the system scheme by default', async () => {
    mockedSystemScheme.mockReturnValue('dark');
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith() });
    expect(result.current.name).toBe('dark');
  });

  it('uses the light theme when the system is light', async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith() });
    expect(result.current.name).toBe('light');
  });

  it('lets an explicit preference override the system scheme', async () => {
    mockedSystemScheme.mockReturnValue('dark');
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith('light') });
    expect(result.current.name).toBe('light');
  });

  it('switches theme when the preference changes', async () => {
    const { result } = await renderHook(() => ({ theme: useTheme(), ...useThemePreference() }), {
      wrapper: wrapperWith('light'),
    });
    expect(result.current.theme.name).toBe('light');
    await act(async () => result.current.setPreference('dark'));
    expect(result.current.theme.name).toBe('dark');
    expect(result.current.preference).toBe('dark');
  });

  it('reports preference changes so the app can persist them', async () => {
    const onPreferenceChange = jest.fn();
    const { result } = await renderHook(() => useThemePreference(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <AppThemeProvider onPreferenceChange={onPreferenceChange}>{children}</AppThemeProvider>
      ),
    });
    await act(async () => result.current.setPreference('dark'));
    expect(onPreferenceChange).toHaveBeenCalledWith('dark');
  });

  it('throws a clear error when used outside the provider', async () => {
    const Consumer = () => {
      useTheme();
      return null;
    };
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(render(<Consumer />)).rejects.toThrow(/AppThemeProvider/);
    jest.mocked(console.error).mockRestore();
  });
});
