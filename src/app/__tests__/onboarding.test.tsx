import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { listDecks } from '@/features/decks/repository';
import { getSetting } from '@/features/settings/repository';
import { createTestDb } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';
import { openSection } from '@/test-utils/settings';

jest.unmock('@/features/onboarding/launch');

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

async function next(times = 1) {
  for (let i = 0; i < times; i += 1) await fireEvent.press(screen.getByTestId('onboarding-next'));
}

describe('Onboarding', () => {
  it('fresh install → intro → lands on a starter deck ready to study', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId('onboarding-page-0')).toBeOnTheScreen();
    await next();
    expect(screen.getByTestId('onboarding-page-1')).toBeOnTheScreen();
    await next();
    await fireEvent.press(screen.getByTestId('onboarding-target-fr'));
    await fireEvent.press(screen.getByTestId('onboarding-goal-plus'));
    await next();
    expect(screen.getByTestId('onboarding-starter-yes')).toBeSelected();
    await fireEvent.press(screen.getByTestId('onboarding-finish'));

    expect(await screen.findByTestId('screen-deck')).toBeOnTheScreen();
    expect(screen.getByTestId('deck-title')).toHaveTextContent('100 essential English words');
    expect(screen.getByTestId('study-deck')).toBeEnabled();
    expect(getSetting(mockDb, 'dailyGoal')).toBe(25);
    expect(listDecks(mockDb)[0]).toMatchObject({ targetLang: 'fr', cardCount: 100 });
  });

  it('can go back a page, or finish without a deck', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    await next(2);
    await fireEvent.press(screen.getByTestId('onboarding-back'));
    expect(screen.getByTestId('onboarding-page-1')).toBeOnTheScreen();
    await next(2);
    await fireEvent.press(screen.getByTestId('onboarding-starter-no'));
    await fireEvent.press(screen.getByTestId('onboarding-finish'));
    expect(await screen.findByTestId('decks-empty')).toBeOnTheScreen();
    expect(listDecks(mockDb)).toEqual([]);
  });

  it('skipping lands on Decks and the intro never opens again', async () => {
    const first = await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('onboarding-skip'));
    expect(await screen.findByTestId('decks-empty')).toBeOnTheScreen();
    expect(getSetting(mockDb, 'onboardingDone')).toBe(true);
    await first.unmount();

    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId('decks-empty')).toBeOnTheScreen();
    expect(screen.queryByTestId('screen-onboarding')).toBeNull();
  });

  it('can be replayed from Settings without adding a deck by default', async () => {
    const first = await renderRouter(appRoutes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('onboarding-skip'));
    await first.unmount();

    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('tools');
    await fireEvent.press(await screen.findByTestId('replay-onboarding'));
    expect(await screen.findByTestId('onboarding-page-0')).toBeOnTheScreen();
    await next(3);
    expect(screen.getByTestId('onboarding-starter-no')).toBeSelected();
    await fireEvent.press(screen.getByTestId('onboarding-finish'));
    expect(await screen.findByTestId('screen-settings')).toBeOnTheScreen();
    expect(listDecks(mockDb)).toEqual([]);
  });
  it('the starter deck it lands on goes back to Decks (no dead end)', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    await next(3);
    await fireEvent.press(screen.getByTestId('onboarding-finish'));
    expect(await screen.findByTestId('screen-deck')).toBeOnTheScreen();
    expect(router.canGoBack()).toBe(true);
    await act(() => router.back());
    expect(await screen.findByTestId('screen-decks')).toBeOnTheScreen();
    expect(screen.queryByTestId('screen-onboarding')).toBeNull();
  });

  it('can be skipped from the last page too, without adding the deck', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    await next(3);
    expect(screen.getByTestId('onboarding-starter-yes')).toBeSelected();
    await fireEvent.press(screen.getByTestId('onboarding-skip'));
    expect(await screen.findByTestId('decks-empty')).toBeOnTheScreen();
    expect(listDecks(mockDb)).toEqual([]);
    expect(getSetting(mockDb, 'onboardingDone')).toBe(true);
  });
});
