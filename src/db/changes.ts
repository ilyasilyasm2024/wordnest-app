/**
 * Tiny change-notification bus: mutations call `notifyChanged('decks')`, and
 * `useDbQuery(['decks'], …)` re-runs its query. Works the same with expo-sqlite and the test DB.
 */
export type TableName =
  'decks' | 'cards' | 'card_progress' | 'review_logs' | 'tags' | 'card_tags' | 'settings';

type Listener = () => void;

const versions = new Map<TableName, number>();
const listeners = new Set<Listener>();

export function notifyChanged(...tables: TableName[]): void {
  for (const table of tables) {
    versions.set(table, (versions.get(table) ?? 0) + 1);
  }
  for (const listener of listeners) listener();
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A string that changes whenever any of `tables` changes. */
export function versionKey(tables: readonly TableName[]): string {
  return tables.map((table) => `${table}:${versions.get(table) ?? 0}`).join('|');
}
