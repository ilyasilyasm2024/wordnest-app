import { randomUUID } from 'expo-crypto';

/** A new random UUID v4 — ids are UUIDs everywhere (needed for sync). */
export function newId(): string {
  return randomUUID();
}
