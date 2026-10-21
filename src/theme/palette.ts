/**
 * Raw color values — the ONLY file in the app allowed to contain color literals.
 * Colors here have no meaning; themes in `./themes/` map them to semantic tokens.
 * To rebrand the app, change which palette colors a theme points to (or edit values here).
 */
export const palette = {
  white: '#FFFFFF',
  black: '#000000',

  gray50: '#F8FAFC',
  gray100: '#F1F5F9',
  gray200: '#E2E8F0',
  gray300: '#CBD5E1',
  gray400: '#94A3B8',
  gray500: '#64748B',
  gray600: '#475569',
  gray700: '#334155',
  gray800: '#1E293B',
  gray900: '#0F172A',
  gray950: '#020617',

  indigo50: '#EEF2FF',
  indigo200: '#C7D2FE',
  indigo300: '#A5B4FC',
  indigo400: '#818CF8',
  indigo600: '#4F46E5',
  indigo800: '#3730A3',
  indigo950: '#1E1B4B',

  teal400: '#2DD4BF',
  teal700: '#0F766E',

  green400: '#4ADE80',
  green700: '#15803D',

  red400: '#F87171',
  red700: '#B91C1C',

  amber400: '#FBBF24',
  amber500: '#F59E0B',
  amber700: '#B45309',

  sky400: '#38BDF8',
  sky700: '#0369A1',

  violet500: '#8B5CF6',
  pink500: '#EC4899',
  orange400: '#FB923C',
  orange500: '#F97316',
  orange700: '#C2410C',
  emerald500: '#10B981',
  cyan500: '#06B6D4',
  rose500: '#F43F5E',

  overlayLight: 'rgba(15, 23, 42, 0.45)',
  overlayDark: 'rgba(2, 6, 23, 0.7)',
} as const;

export type PaletteColor = keyof typeof palette;
