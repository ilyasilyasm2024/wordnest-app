/**
 * Sync merge rules (pure). Last write wins per row, using the **time of the change** (the local
 * outbox `changed_at`, sent to the server as `updated_at`).
 */

export type RemoteMeta = { updated_at: number; purged: boolean };

/**
 * What to do with a row pulled from the server.
 * `pendingAt` is the time of an unsynced local change to the same row (undefined if none).
 * Equal times: the server wins, so every device ends up with the same value.
 */
export type Decision = 'apply' | 'delete' | 'skip';

export function decide(
  remote: RemoteMeta,
  local: { exists: boolean; pendingAt?: number },
): Decision {
  if (local.pendingAt !== undefined && local.pendingAt > remote.updated_at) return 'skip';
  if (remote.purged) return local.exists ? 'delete' : 'skip';
  return 'apply';
}

/**
 * Two phones can create the same tag name offline with different ids. The smallest id wins on
 * every device, so they converge. Returns, for a name clash, the id to keep.
 */
export function canonicalTagId(a: string, b: string): string {
  return a < b ? a : b;
}

/** Retry delay after `failures` failed syncs in a row: 5 s, 10 s, 20 s… up to 10 min. */
export function backoffMs(failures: number): number {
  if (failures <= 0) return 0;
  return Math.min(10 * 60_000, 5_000 * 2 ** (failures - 1));
}
