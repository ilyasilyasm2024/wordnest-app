/** App update check (pure): compare versions like "1.10.2" and decide what to show. */

export type UpdateStatus = 'none' | 'optional' | 'required';
export type VersionPolicy = { latest: string; min: string };

/** Compares dotted versions numerically: -1, 0 or 1. Missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const pb = b.split('.').map((part) => Number.parseInt(part, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

const VERSION = /^\d+(\.\d+){0,3}$/;

export function isVersion(value: unknown): value is string {
  return typeof value === 'string' && VERSION.test(value.trim());
}

/**
 * Below the minimum → required; below the latest → optional (unless the user already chose
 * "Later" for that latest version); else none.
 */
export function updateStatus(
  current: string,
  policy: VersionPolicy,
  dismissedVersion?: string,
): UpdateStatus {
  if (compareVersions(current, policy.min) < 0) return 'required';
  if (compareVersions(current, policy.latest) < 0) {
    return dismissedVersion && compareVersions(dismissedVersion, policy.latest) >= 0
      ? 'none'
      : 'optional';
  }
  return 'none';
}
