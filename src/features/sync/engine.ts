import { and, eq, ne } from 'drizzle-orm';

import { cardTags, tags } from '@/db/schema';
import type { AppDatabase } from '@/db/types';

import {
  applyingRemote,
  clearCursors,
  clearOutbox,
  dropPending,
  getState,
  queueChange,
  queueEverything,
  readOutbox,
  setState,
  TABLES,
  type OutboxEntry,
} from './local';
import { canonicalTagId, decide } from './merge';
import { SYNC_TABLES, type RemoteRow, type SyncRemote, type SyncTable } from './remote';

const PAGE = 1000;
const PUSH_CHUNK = 500;

export type SyncResult = { pulled: number; applied: number; pushed: number };

/**
 * One full sync: pull what changed on the server, merge it (last write wins, review logs are a
 * union), then upload local changes. Safe to repeat; never deletes local data on its own: a row is
 * only removed when the server says it was deleted more recently than any local change.
 */
export async function syncOnce(
  db: AppDatabase,
  remote: SyncRemote,
  userId: string,
  nowMs: () => number = Date.now,
): Promise<SyncResult> {
  if (getState(db, 'user') !== userId) {
    // First sync for this account on this phone: start from scratch and upload everything here.
    clearCursors(db);
    queueEverything(db);
    setState(db, 'user', userId);
  }

  const pulled = {} as Record<SyncTable, RemoteRow[]>;
  const cursors = {} as Record<SyncTable, number>;
  let pulledCount = 0;
  for (const table of SYNC_TABLES) {
    let cursor = Number(getState(db, `cursor:${table}`) ?? 0);
    const rows: RemoteRow[] = [];
    for (;;) {
      const page = await remote.pull(table, cursor, PAGE);
      rows.push(...page);
      for (const row of page) cursor = Math.max(cursor, Number(row.rev ?? 0));
      if (page.length < PAGE) break;
    }
    pulled[table] = rows;
    cursors[table] = cursor;
    pulledCount += rows.length;
  }

  const applied = applyPulled(db, pulled, nowMs());
  for (const table of SYNC_TABLES) setState(db, `cursor:${table}`, String(cursors[table]));

  const pushed = await pushOutbox(db, remote);
  setState(db, 'lastSyncedAt', String(nowMs()));
  return { pulled: pulledCount, applied, pushed };
}

/** Uploads every queued local change; entries are cleared once the server has them. */
export async function pushOutbox(db: AppDatabase, remote: SyncRemote): Promise<number> {
  const byTable = new Map<SyncTable, OutboxEntry[]>();
  for (const entry of readOutbox(db)) {
    byTable.set(entry.table, [...(byTable.get(entry.table) ?? []), entry]);
  }
  let pushed = 0;
  for (const table of SYNC_TABLES) {
    const entries = byTable.get(table) ?? [];
    for (let i = 0; i < entries.length; i += PUSH_CHUNK) {
      const chunk = entries.slice(i, i + PUSH_CHUNK);
      const rows = TABLES[table].read(
        db,
        chunk.map((entry) => entry.key),
      );
      await remote.push(
        table,
        chunk.map((entry) => ({
          ...(rows.get(entry.key) ?? TABLES[table].tombstone(entry.key)),
          updated_at: entry.changedAt,
        })) as RemoteRow[],
      );
      clearOutbox(db, chunk);
      pushed += chunk.length;
    }
  }
  return pushed;
}

/** Writes pulled rows locally (muted triggers), then merges duplicate tags as local changes. */
function applyPulled(db: AppDatabase, pulled: Record<SyncTable, RemoteRow[]>, now: number): number {
  const pending = new Map(readOutbox(db).map((e) => [`${e.table}|${e.key}`, e.changedAt]));
  const clashes: { remote: RemoteRow; localId: string }[] = [];
  const clashIds = new Set<string>();
  const deferredLinks: RemoteRow[] = [];
  let applied = 0;

  applyingRemote(db, (tx) => {
    for (const table of SYNC_TABLES) {
      const spec = TABLES[table];
      for (const row of pulled[table]) {
        if (table === 'card_tags' && clashIds.has(String(row.tag_id))) {
          deferredLinks.push(row);
          continue;
        }
        const key = spec.keyOf(row);
        const decision = decide(row, {
          exists: spec.exists(tx, key),
          pendingAt: pending.get(`${table}|${key}`),
        });
        if (decision === 'skip') continue;
        if (table === 'tags' && decision === 'apply') {
          const clash = tx
            .select({ id: tags.id })
            .from(tags)
            .where(and(eq(tags.name, String(row.name)), ne(tags.id, key)))
            .get();
          if (clash) {
            clashes.push({ remote: row, localId: clash.id });
            clashIds.add(key);
            continue;
          }
        }
        try {
          if (decision === 'apply') spec.apply(tx, row);
          else spec.remove(tx, key);
          dropPending(tx, table, key);
          applied += 1;
        } catch {
          // Orphan (its deck/word was deleted): nothing to attach it to.
        }
      }
    }
  });

  if (clashes.length > 0) {
    // Same tag name created on two phones: keep the smallest id everywhere (recorded as local
    // changes, so the other phones get the merge too).
    db.transaction((tx) => {
      const redirect = new Map<string, string>();
      for (const { remote, localId } of clashes) {
        const remoteId = String(remote.id);
        if (canonicalTagId(remoteId, localId) === remoteId) {
          const links = tx.select().from(cardTags).where(eq(cardTags.tagId, localId)).all();
          tx.update(tags)
            .set({ name: `${String(remote.name)} (${localId})` })
            .where(eq(tags.id, localId))
            .run();
          TABLES.tags.apply(tx, remote);
          for (const link of links) {
            tx.insert(cardTags)
              .values({ cardId: link.cardId, tagId: remoteId })
              .onConflictDoNothing()
              .run();
          }
          tx.delete(tags).where(eq(tags.id, localId)).run();
        } else {
          queueChange(tx, 'tags', remoteId, now);
          redirect.set(remoteId, localId);
        }
        applied += 1;
      }
      for (const row of deferredLinks) {
        if (row.purged) continue;
        const tagId = redirect.get(String(row.tag_id)) ?? String(row.tag_id);
        try {
          tx.insert(cardTags)
            .values({ cardId: String(row.card_id), tagId })
            .onConflictDoNothing()
            .run();
          applied += 1;
        } catch {
          // Orphan link.
        }
      }
    });
  }
  return applied;
}
