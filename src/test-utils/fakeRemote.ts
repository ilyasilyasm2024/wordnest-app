import {
  REMOTE_KEYS,
  type RemoteRow,
  type SyncRemote,
  type SyncTable,
} from '@/features/sync/remote';

/**
 * In-memory server with the same rules as the Supabase trigger: every write gets a new `rev`,
 * an older `updated_at` never overwrites a newer one, review logs keep the first write.
 */
export function fakeRemote() {
  let rev = 0;
  let online = true;
  const tables = new Map<SyncTable, Map<string, RemoteRow>>();
  const table = (name: SyncTable) => {
    if (!tables.has(name)) tables.set(name, new Map());
    return tables.get(name)!;
  };
  const offlineError = () => new TypeError('Network request failed');

  const remote: SyncRemote & {
    setOnline(value: boolean): void;
    rows(name: SyncTable): RemoteRow[];
    pushes: number;
  } = {
    pushes: 0,
    async pull(name, afterRev, limit) {
      if (!online) throw offlineError();
      return [...table(name).values()]
        .filter((row) => (row.rev ?? 0) > afterRev)
        .sort((a, b) => (a.rev ?? 0) - (b.rev ?? 0))
        .slice(0, limit)
        .map((row) => ({ ...row }));
    },
    async push(name, rows) {
      if (!online) throw offlineError();
      remote.pushes += 1;
      for (const row of rows) {
        const key = REMOTE_KEYS[name].map((column) => row[column]).join(':');
        const existing = table(name).get(key);
        if (existing && name === 'review_logs') continue;
        if (existing && row.updated_at < existing.updated_at) continue;
        rev += 1;
        table(name).set(key, { ...row, rev });
      }
    },
    setOnline(value) {
      online = value;
    },
    rows(name) {
      return [...table(name).values()];
    },
  };
  return remote;
}
