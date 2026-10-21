import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { decks } from '@/db/schema';
import { createTestDb, makeDeck } from '@/test-utils';

import { notifyChanged } from '../changes';
import { DbProvider } from '../DbProvider';
import type { AppDatabase } from '../types';
import { useDbQuery } from '../useDbQuery';

const countDecks = (db: AppDatabase) => db.select().from(decks).all().length;

describe('useDbQuery', () => {
  it('re-runs when a watched table is notified', async () => {
    const db = createTestDb();
    const query = jest.fn(countDecks);
    const { result } = await renderHook(() => useDbQuery(['decks'], query), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <DbProvider db={db}>{children}</DbProvider>
      ),
    });
    expect(result.current).toBe(0);

    makeDeck(db);
    expect(result.current).toBe(0); // not notified yet
    await act(async () => notifyChanged('decks'));
    expect(result.current).toBe(1);
  });

  it('ignores changes to other tables', async () => {
    const db = createTestDb();
    const query = jest.fn(countDecks);
    await renderHook(() => useDbQuery(['decks'], query), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <DbProvider db={db}>{children}</DbProvider>
      ),
    });
    const calls = query.mock.calls.length;
    await act(async () => notifyChanged('tags'));
    expect(query.mock.calls.length).toBe(calls);
  });
});
