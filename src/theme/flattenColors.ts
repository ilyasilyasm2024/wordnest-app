import type { Theme } from './types';

/** Flattens theme colors into [token path, value] pairs, e.g. ['text.primary', <color value>]. */
export function flattenColors(colors: Theme['colors']): [string, string][] {
  const entries: [string, string][] = [];
  const walk = (node: unknown, path: string) => {
    if (typeof node === 'string') {
      entries.push([path, node]);
    } else if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        walk(value, path ? `${path}.${key}` : key);
      }
    }
  };
  walk(colors, '');
  return entries;
}
