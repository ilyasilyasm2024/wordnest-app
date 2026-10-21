# 05 — Design System (global, flexible styling)

Goal: the whole look of the app (colors, text, spacing, shapes) is defined **in one place** — `src/theme/`. Changing the brand color, the background, the text color or the font must be a **one-file edit**, and must never require touching screens or components.

## Three layers of tokens

```
1. palette.ts      raw colors (no meaning)        blue500, gray900, green400 …
        ↓
2. themes/*.ts     semantic tokens (meaning)      colors.background, colors.text.primary, colors.primary …
        ↓
3. components      use semantic tokens only       <Text variant="body" color="secondary" />
```

Components and screens **only** know layer 2. To rebrand: change which palette colors the semantic tokens point to. To add a theme (e.g. "sepia", "high contrast"): add one file in `themes/` implementing the same `Theme` type.

## Files

```
src/theme/
  contrast.ts       # WCAG contrast ratio (used by tests)
  flattenColors.ts  # theme colors → [token path, value] (tests + Theme preview)
  useSystemColorScheme.ts # OS light/dark (isolated so tests can mock it)
  palette.ts        # raw color values — the ONLY place hex/rgb values are allowed
  tokens.ts         # spacing, radii, font families, font sizes, line heights, shadows, durations
  types.ts          # Theme type (TypeScript forces every theme to define every token)
  themes/
    light.ts
    dark.ts
    index.ts        # registry: { light, dark, ... } — add new themes here
  ThemeProvider.tsx # picks theme (system / user setting), exposes it via context
  useTheme.ts       # hook → current theme
  makeStyles.ts     # makeStyles((theme) => StyleSheet) helper, memoized per theme
```

## Semantic color tokens (v1)

| Token | Used for |
|---|---|
| `background` | Screen background |
| `surface` / `surfaceAlt` | Cards, sheets, list rows / secondary surfaces |
| `border` / `divider` | Outlines, separators |
| `text.primary` / `text.secondary` / `text.muted` / `text.inverse` | Main text / subtitles / hints & placeholders / text on dark/colored backgrounds |
| `text.warning` | Readable warning text on background/surface (`warning` itself is a fill color) |
| `primary` / `onPrimary` / `primaryMuted` | Brand color (buttons, highlights) / text on it / soft backgrounds |
| `secondary` / `onSecondary` | Accent |
| `success` / `onSuccess` | Correct answer, goal reached |
| `danger` / `onDanger` | Wrong answer, delete |
| `warning` / `onWarning` | "Almost" answers, warnings |
| `rating.again` / `rating.hard` / `rating.good` / `rating.easy` | The 4 study buttons |
| `difficulty[0..2]` | Difficulty badge text/outline: Medium, Difficult, Very difficult (contrast-tested on surface & background) |
| `overlay` | Modal backdrop |
| `deckColors[]` | Choices offered when picking a deck color |

## Typography

- Text **variants** instead of raw sizes: `display`, `title`, `heading`, `subheading`, `body`, `bodySmall`, `caption`, `label`, `button`, `cardTerm` (big word on flashcards).
- Each variant = `{ fontFamily, fontSize, lineHeight, fontWeight, letterSpacing }` defined in `tokens.ts`.
- Font families defined once (`fonts.regular`, `fonts.medium`, `fonts.bold`, plus an Arabic-capable family). Changing the font = edit `tokens.ts` + load the font file.
- Respects system font scaling.

## Spacing, radius, elevation

- Spacing scale: `xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32` → used as `theme.spacing.lg`.
- Radii: `sm 6 · md 10 · lg 16 · full 999`.
- Shadows/elevation presets: `none · sm · md`.

## Primitive components (the only way screens build UI)

`Screen`, `Text` (`variant`, `color` props mapped to tokens), `Button` (`variant`: primary/secondary/ghost/danger; `size`), `TextField`, `Card`, `Chip`, `IconButton`, `Divider`, `Spacer`, `EmptyState`, `ProgressBar`.
Screens compose these; they don't style raw `View`/`Text` with colors.

## Theme selection

- Setting `theme`: `system` (default) | `light` | `dark` | any future theme name.
- (Later, optional) user-selectable **accent color**: the theme builder takes `primary` from a small list of palette options → whole app re-tints.

## Rules (enforced)

1. **No color literals outside `src/theme/palette.ts`** — ESLint `react-native/no-color-literals` + `npm run check:colors` (in `verify`) that scans `src/` for hex / `rgb(a)` / `hsl(a)`. Test files (`__tests__/`) are exempt (they never ship and may need fixtures).
2. **No inline styles** in screens/components (`react-native/no-inline-styles`); use `makeStyles`.
3. **No raw `fontSize`/`fontFamily`** outside `src/theme/` — use `<Text variant>`.
4. **No raw spacing numbers** in components when a token exists (reviewed, not linted).
5. New visual need → add a **semantic token** first, then use it.

## Tests

- Type-level: every theme satisfies `Theme` (compile error otherwise).
- Unit: every theme in the registry has all tokens (runtime check, catches `undefined`).
- Contrast: `text.primary` on `background`/`surface`, and every `onX` on `X`, have WCAG contrast ≥ 4.5 (light & dark). Adding a bad color fails `verify`.
- Component: `Text`/`Button` render the colors from the active theme; switching provider theme changes the rendered style.
- Static: the "no color literals outside theme" check runs in `npm run verify`.
