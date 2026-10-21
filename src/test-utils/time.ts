/** A fixed reference instant for deterministic tests. Logic never reads the clock itself. */
export const FIXED_NOW = new Date('2026-01-15T10:00:00.000Z');

/** Returns a fresh copy of FIXED_NOW, optionally shifted by `offsetMs`. */
export function fixedNow(offsetMs = 0): Date {
  return new Date(FIXED_NOW.getTime() + offsetMs);
}
