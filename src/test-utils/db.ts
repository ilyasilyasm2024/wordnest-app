import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'fs';
import os from 'os';
import path from 'path';

import * as schema from '@/db/schema';

export const MIGRATIONS_FOLDER = path.resolve(__dirname, '../db/migrations');

/** Assignable to `AppDatabase` (what repositories take), plus the raw client for SQL checks. */
type TestDb = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

function openInMemory(): TestDb {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  return drizzle(sqlite, { schema });
}

/** A fresh in-memory SQLite database with all migrations applied — same SQL as on the device. */
export function createTestDb(): TestDb {
  const db = openInMemory();
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}

/**
 * A database with only the first `count` migrations applied (an older app version), for testing
 * that upgrading keeps existing data. Finish with `migrateToLatest(db)`.
 */
export function createTestDbAtMigration(count: number): TestDb {
  const journalPath = path.join(MIGRATIONS_FOLDER, 'meta', '_journal.json');
  const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'migrations-'));
  fs.mkdirSync(path.join(folder, 'meta'));
  const entries = journal.entries.slice(0, count);
  fs.writeFileSync(
    path.join(folder, 'meta', '_journal.json'),
    JSON.stringify({ ...journal, entries }),
  );
  for (const entry of entries) {
    fs.copyFileSync(
      path.join(MIGRATIONS_FOLDER, `${entry.tag}.sql`),
      path.join(folder, `${entry.tag}.sql`),
    );
  }
  const db = openInMemory();
  migrate(db, { migrationsFolder: folder });
  return db;
}

export function migrateToLatest(db: TestDb): void {
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}
