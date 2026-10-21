import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { getSetting } from '@/features/settings/repository';
import { createTestDb } from '@/test-utils';
import { themes } from '@/theme';

import { appRoutes as routes } from '@/test-utils/appRoutes';

import journal from '../../db/migrations/meta/_journal.json';
import { openSection } from '@/test-utils/settings';

// The real gate opens native SQLite; tests provide an in-memory database instead.
let mockDb: AppDatabase;
jest.mock('@/db/DatabaseGate', () => {
  const { createElement } = jest.requireActual('react');
  const { DbProvider } = jest.requireActual('@/db/DbProvider');
  return {
    DatabaseGate: ({ children }: { children: unknown }) =>
      createElement(DbProvider, { db: mockDb }, children),
  };
});

beforeEach(() => {
  mockDb = createTestDb();
});

describe('app navigation', () => {
  it('opens on the Decks tab with its empty state', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    expect(await screen.findByTestId('screen-decks')).toBeOnTheScreen();
    expect(screen.getByText('My decks')).toBeOnTheScreen();
    expect(screen.getByText('No decks yet')).toBeOnTheScreen();
  });

  it.each([
    ['tab-review', 'screen-review', 'No cards yet'],
    ['tab-stats', 'screen-stats', 'No data yet'],
    ['tab-settings', 'screen-settings', 'Settings'],
  ])('switches to %s', async (tabId, screenId, text) => {
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId(tabId));
    expect(await screen.findByTestId(screenId)).toBeOnTheScreen();
    expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  });

  it('opens the theme preview from Settings in development', async () => {
    await renderRouter(routes, { initialUrl: '/settings' });
    await openSection('developer');
    await fireEvent.press(await screen.findByTestId('open-theme-preview'));
    expect(await screen.findByTestId('screen-theme-preview')).toBeOnTheScreen();
    expect(screen.getByText('text.primary')).toBeOnTheScreen();
  });

  it('shows the database status in the developer section', async () => {
    await renderRouter(routes, { initialUrl: '/settings' });
    await openSection('developer');
    expect(await screen.findByTestId('db-status')).toHaveTextContent(
      `Database ready · schema v${journal.entries.length}`,
    );
  });

  it('remembers the theme choice after the app restarts', async () => {
    const first = await renderRouter(routes, { initialUrl: '/settings' });
    await openSection('appearance');
    await fireEvent.press(await screen.findByTestId('theme-option-dark'));
    expect(getSetting(mockDb, 'themePreference')).toBe('dark');
    await first.unmount();

    // "Restart": mount the whole app again on the same database.
    await renderRouter(routes, { initialUrl: '/settings' });
    await openSection('appearance');
    expect(await screen.findByTestId('theme-option-dark')).toBeSelected();
    expect(screen.getByTestId('screen-settings')).toHaveStyle({
      backgroundColor: themes.dark.colors.background,
    });
  });
});
