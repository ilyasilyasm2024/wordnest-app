import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { subscribe, versionKey, type TableName } from './changes';
import { useDb } from './DbProvider';
import type { AppDatabase } from './types';

/**
 * Runs the query for a given data version. `version` is a real argument (not just a memo dep)
 * so that any memoizer — including the React Compiler, which drops unused deps — re-runs the
 * query when the data changes.
 */
function runQuery<T>(query: (db: AppDatabase) => T, db: AppDatabase, version: string): T {
  if (version === '') throw new Error('useDbQuery: missing data version');
  return query(db);
}

/**
 * Runs a synchronous query and re-runs it whenever one of `tables` changes (see `notifyChanged`)
 * or when `query` changes. Pass a stable `query`: a module-level function, or `useCallback`
 * with the query's own dependencies.
 */
export function useDbQuery<T>(tables: readonly TableName[], query: (db: AppDatabase) => T): T {
  const db = useDb();
  const tablesKey = tables.join(',');
  const getVersion = useCallback(
    () => versionKey(tablesKey.split(',') as TableName[]),
    [tablesKey],
  );
  const version = useSyncExternalStore(subscribe, getVersion, getVersion);
  return useMemo(() => runQuery(query, db, version), [db, query, version]);
}
