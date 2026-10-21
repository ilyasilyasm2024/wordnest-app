import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Any synchronous Drizzle SQLite database with our schema: expo-sqlite in the app,
 * better-sqlite3 in tests. Repositories take this type so they work with both.
 */
export type AppDatabase = BaseSQLiteDatabase<'sync', unknown, typeof schema>;
