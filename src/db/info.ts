import { sql } from 'drizzle-orm';

import type { AppDatabase } from './types';

/** Number of applied migrations (= schema version). */
export function getSchemaVersion(db: AppDatabase): number {
  const row = db.get<{ count: number }>(sql`SELECT COUNT(*) AS count FROM __drizzle_migrations`);
  return row?.count ?? 0;
}
