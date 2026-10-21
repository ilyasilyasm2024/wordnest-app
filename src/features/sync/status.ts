/** Sync status shared by the runner and the UI (a tiny external store). */
export type SyncStatus = {
  state: 'off' | 'idle' | 'syncing' | 'error';
  lastSyncedAt: number | null;
  /** The server's / network's message for the last failure (shown under "Sync failed"). */
  error?: string;
};

let status: SyncStatus = { state: 'off', lastSyncedAt: null };
const listeners = new Set<() => void>();

export function getSyncStatus(): SyncStatus {
  return status;
}

export function setSyncStatus(next: Partial<SyncStatus>): void {
  status = { ...status, ...next };
  listeners.forEach((listener) => listener());
}

export function subscribeSyncStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let requested: (() => void) | null = null;

/** "Sync now": asks the running sync loop (if signed in) to sync right away. */
export function requestSync(): void {
  requested?.();
}

export function setSyncRequester(run: (() => void) | null): void {
  requested = run;
}
