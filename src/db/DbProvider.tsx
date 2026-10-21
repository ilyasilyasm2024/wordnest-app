import { createContext, useContext, type ReactNode } from 'react';

import type { AppDatabase } from './types';

const DbContext = createContext<AppDatabase | null>(null);

export function DbProvider({ db, children }: { db: AppDatabase; children: ReactNode }) {
  return <DbContext.Provider value={db}>{children}</DbContext.Provider>;
}

/** The app database. Only available below <DbProvider> (i.e. after migrations ran). */
export function useDb(): AppDatabase {
  const db = useContext(DbContext);
  if (!db) {
    throw new Error('useDb must be used inside <DbProvider>.');
  }
  return db;
}
