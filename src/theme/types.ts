import type { iconSizes, radii, sizes, spacing, typography } from './tokens';

export type Rating = 'again' | 'hard' | 'good' | 'easy';

/** Semantic colors. Components use these — never palette values directly. */
export type ThemeColors = {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  divider: string;
  text: {
    primary: string;
    secondary: string;
    muted: string;
    inverse: string;
    /** Readable warning text on background/surface (the `warning` fill is for backgrounds). */
    warning: string;
  };
  primary: string;
  onPrimary: string;
  primaryMuted: string;
  secondary: string;
  onSecondary: string;
  success: string;
  onSuccess: string;
  danger: string;
  onDanger: string;
  warning: string;
  onWarning: string;
  rating: Record<Rating, string>;
  onRating: Record<Rating, string>;
  /** Text/outline color of difficulty badges: Medium, Difficult, Very difficult. */
  difficulty: readonly [string, string, string];
  /** Activity heatmap, from no activity (0) to the busiest days (4). */
  heat: readonly [string, string, string, string, string];
  /** Background of card picture frames (pictures sit on white, like a photo). */
  imageFrame: string;
  overlay: string;
  shadow: string;
  deckColors: readonly string[];
};

export type ColorScheme = 'light' | 'dark';

export type Theme = {
  name: string;
  scheme: ColorScheme;
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  iconSizes: typeof iconSizes;
  sizes: typeof sizes;
};
