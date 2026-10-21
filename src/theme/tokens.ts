import type { TextStyle } from 'react-native';

/** Spacing scale — use `theme.spacing.md` instead of raw numbers. */
export const spacing = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 6,
  md: 10,
  lg: 16,
  full: 999,
} as const;

/**
 * Font families. `undefined` = platform system font.
 * To change the app font: load it (expo-font) and put its name here.
 */
export const fonts: { regular?: string; medium?: string; bold?: string } = {
  regular: undefined,
  medium: undefined,
  bold: undefined,
};

type TextVariantStyle = Pick<
  TextStyle,
  'fontFamily' | 'fontSize' | 'lineHeight' | 'fontWeight' | 'letterSpacing'
>;

/** Text variants — the only way components pick a text size. */
export const typography = {
  display: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 41, fontWeight: '700' },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  heading: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, fontWeight: '600' },
  subheading: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodySmall: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, fontWeight: '400' },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, fontWeight: '400' },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, fontWeight: '500' },
  button: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 20, fontWeight: '600' },
  cardTerm: { fontFamily: fonts.medium, fontSize: 32, lineHeight: 40, fontWeight: '600' },
} as const satisfies Record<string, TextVariantStyle>;

export type TextVariant = keyof typeof typography;

export const iconSizes = {
  sm: 16,
  md: 22,
  lg: 28,
  xl: 48,
} as const;

/** Fixed element sizes (charts). */
export const sizes = {
  /** Height of the bar charts on the Statistics screen. */
  chartHeight: 120,
  /** One day square in the activity heatmap. */
  heatCell: 14,
  /** Height of a card picture frame (regular / compact, e.g. answer feedback). */
  imageFrame: 180,
  imageFrameCompact: 120,
} as const;

/** Animation durations in ms. */
export const durations = {
  fast: 150,
  normal: 250,
  slow: 400,
} as const;
