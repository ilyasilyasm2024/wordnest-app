import { eq } from 'drizzle-orm';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { cardProgress } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { setSetting } from '@/features/settings/repository';
import { createTestDb } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';
import { openSection } from '@/test-utils/settings';

// A store build: minutes / hours box intervals are not offered.
jest.mock('@/features/study/leitnerUnits', () => ({ leitnerTestUnitsEnabled: () => false }));

let mockDb: AppDatabase;
jest.mock('@/db/DatabaseGate', () => {
  const { createElement } = jest.requireActual('react');
  const { DbProvider } = jest.requireActual('@/db/DbProvider');
  return {
    DatabaseGate: ({ children }: { children: unknown }) =>
      createElement(DbProvider, { db: mockDb }, children),
  };
});

const DAY = 86_400_000;

beforeEach(() => {
  mockDb = createTestDb();
});

describe('Leitner boxes in a store build', () => {
  it('Settings shows days only (no minutes / hours choice)', async () => {
    setSetting(
      mockDb,
      'memorization',
      { method: 'leitner', leitnerDays: [1, 2, 4, 7, 14, 30, 60], leitnerUnit: 'hours' },
      new Date(),
    );
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('memorization');
    expect(screen.queryByTestId('leitner-unit-minutes')).toBeNull();
    expect(screen.queryByTestId('leitner-unit-hours')).toBeNull();
    expect(screen.queryByTestId('leitner-unit-note')).toBeNull();
    expect(screen.getByText('Box 3 · every 4 days')).toBeOnTheScreen();
    expect(screen.getByTestId('section-memorization-summary')).toHaveTextContent(
      'Leitner · 1 · 2 · 4 · 7 · 14 · 30 · 60 days',
    );
  });

  it('a unit saved in a test build (hours) is studied as days', async () => {
    setSetting(
      mockDb,
      'memorization',
      { method: 'leitner', leitnerDays: [1, 2, 4, 7, 14, 30, 60], leitnerUnit: 'hours' },
      new Date(),
    );
    const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
    const card = createCard(mockDb, deck.id, { term: 'apple', translation: 'pomme' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    await fireEvent.press(await screen.findByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId('rate-good'));
    const progress = mockDb
      .select()
      .from(cardProgress)
      .where(eq(cardProgress.cardId, card.id))
      .get()!;
    expect(Math.round((progress.dueAt.getTime() - Date.now()) / DAY)).toBe(1);
  });
});
