import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert, I18nManager } from 'react-native';

import type { AppDatabase } from '@/db';
import { createDeck, getDeck } from '@/features/decks/repository';
import { getSetting, setSetting } from '@/features/settings/repository';
import { i18n } from '@/i18n';
import { createTestDb } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';
import { openSection } from '@/test-utils/settings';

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

afterEach(async () => {
  jest.restoreAllMocks();
  await i18n.changeLanguage('en');
});

describe('Settings — study', () => {
  it('changes the daily goal in steps of 5 and saves it', async () => {
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('study');
    expect(await screen.findByTestId('daily-goal-value')).toHaveTextContent('20');
    await fireEvent.press(screen.getByTestId('daily-goal-plus'));
    await fireEvent.press(screen.getByTestId('daily-goal-plus'));
    expect(screen.getByTestId('daily-goal-value')).toHaveTextContent('30');
    expect(getSetting(mockDb, 'dailyGoal')).toBe(30);
  });

  it('changes new words per session for every deck (default 7, step 1)', async () => {
    const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('study');
    expect(await screen.findByTestId('new-cards-per-session-value')).toHaveTextContent('7'); // fresh install
    expect(deck.newCardsPerDay).toBe(7);
    await fireEvent.press(screen.getByTestId('new-cards-per-session-minus'));
    expect(screen.getByTestId('new-cards-per-session-value')).toHaveTextContent('6');
    expect(getSetting(mockDb, 'newCardsPerDay')).toBe(6);
    expect(getDeck(mockDb, deck.id)?.newCardsPerDay).toBe(6);
  });
});

describe('Settings — language', () => {
  it('switches the app to French right away and remembers it after a restart', async () => {
    const first = await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('appearance');
    expect(await screen.findByTestId('language-option-system')).toBeSelected();
    await fireEvent.press(screen.getByTestId('language-option-fr'));
    expect(await screen.findAllByText('Réglages')).not.toHaveLength(0); // title + tab
    expect(getSetting(mockDb, 'language')).toBe('fr');
    await first.unmount();
    await i18n.changeLanguage('en');

    // "Restart" on the same database: the stored language wins over the device language.
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('appearance');
    expect(await screen.findByTestId('language-option-fr')).toBeSelected();
    expect(i18n.language).toBe('fr');
  });

  it('asks for a restart when the layout direction changes (Arabic)', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const forceRTL = jest.spyOn(I18nManager, 'forceRTL');
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('appearance');
    await fireEvent.press(await screen.findByTestId('language-option-ar'));
    expect(i18n.language).toBe('ar');
    expect(forceRTL).toHaveBeenCalledWith(true);
    expect(alert).toHaveBeenCalledWith('إعادة التشغيل مطلوبة', expect.any(String));
  });

  it('switches the app to German, without a restart', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('appearance');
    await fireEvent.press(await screen.findByTestId('language-option-de'));
    expect(await screen.findAllByText('Einstellungen')).not.toHaveLength(0); // title + tab
    expect(getSetting(mockDb, 'language')).toBe('de');
    expect(i18n.language).toBe('de');
    expect(alert).not.toHaveBeenCalled();
    await i18n.changeLanguage('en');
  });

  it('does not ask for a restart between left-to-right languages', async () => {
    setSetting(mockDb, 'language', 'en', new Date());
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('appearance');
    await fireEvent.press(await screen.findByTestId('language-option-fr'));
    expect(alert).not.toHaveBeenCalled();
  });
});
