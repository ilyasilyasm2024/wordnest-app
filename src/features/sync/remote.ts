import type { SupabaseClient } from '@supabase/supabase-js';

export const SYNC_TABLES = [
  'decks',
  'cards',
  'tags',
  'card_tags',
  'card_progress',
  'review_logs',
] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];

/** A row as stored on the server (snake_case columns), without user_id. */
export type RemoteRow = Record<string, unknown> & {
  updated_at: number;
  purged: boolean;
  rev?: number;
};

/** Primary key columns on the server (besides user_id). */
export const REMOTE_KEYS: Record<SyncTable, readonly string[]> = {
  decks: ['id'],
  cards: ['id'],
  tags: ['id'],
  card_tags: ['card_id', 'tag_id'],
  card_progress: ['card_id', 'direction'],
  review_logs: ['id'],
};

/** What the sync engine needs from the server. */
export interface SyncRemote {
  /** Rows changed after `afterRev`, oldest change first. */
  pull(table: SyncTable, afterRev: number, limit: number): Promise<RemoteRow[]>;
  /** Upserts rows; the server keeps the newer `updated_at` (review logs: first write wins). */
  push(table: SyncTable, rows: readonly RemoteRow[]): Promise<void>;
}

export function supabaseRemote(client: SupabaseClient, userId: string): SyncRemote {
  return {
    async pull(table, afterRev, limit) {
      const { data, error } = await client
        .from(table)
        .select('*')
        .gt('rev', afterRev)
        .order('rev', { ascending: true })
        .limit(limit);
      if (error) throw error;
      return (data ?? []).map(({ user_id: _owner, ...row }) => row as RemoteRow);
    },
    async push(table, rows) {
      if (rows.length === 0) return;
      const { error } = await client.from(table).upsert(
        rows.map((row) => ({ ...row, user_id: userId })),
        {
          onConflict: ['user_id', ...REMOTE_KEYS[table]].join(','),
          ignoreDuplicates: table === 'review_logs',
        },
      );
      if (error) throw error;
    },
  };
}
