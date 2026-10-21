import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import * as schema from './schema';

/** From the app's working name (Kalimat); kept on purpose: renaming the file would lose user data. */
export const DATABASE_NAME = 'kalimat.db';

let client: { sqlite: SQLiteDatabase; db: ReturnType<typeof createDrizzle> } | null = null;

function createDrizzle(sqlite: SQLiteDatabase) {
  return drizzle(sqlite, { schema });
}

/** Opens (once) the app database on the device. */
export function getDatabase() {
  if (!client) {
    const sqlite = openDatabaseSync(DATABASE_NAME);
    sqlite.execSync('PRAGMA foreign_keys = ON;');
    sqlite.execSync('PRAGMA journal_mode = WAL;');
    client = { sqlite, db: createDrizzle(sqlite) };
  }
  return client.db;
}
