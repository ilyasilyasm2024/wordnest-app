import type { Theme } from '@/theme';

/**
 * Decks store a color as an index into the theme's `deckColors` (as text), so deck colors
 * follow the active theme / palette instead of freezing a hex value in the database.
 */
export function deckColor(theme: Theme, color: string | null | undefined): string {
  const index = Number(color);
  return Number.isInteger(index) && color !== null && color !== undefined && color !== ''
    ? (theme.colors.deckColors[index] ?? theme.colors.primary)
    : theme.colors.primary;
}
