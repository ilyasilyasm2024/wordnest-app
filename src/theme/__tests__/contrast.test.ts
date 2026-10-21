import { contrastRatio, relativeLuminance } from '../contrast';
import { themes } from '../themes';
import type { Rating } from '../types';

const MIN_TEXT_CONTRAST = 4.5; // WCAG AA for normal text

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for identical colors', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#123456', '#123456')).toBeCloseTo(1, 5);
  });

  it('is symmetric and supports short hex', () => {
    expect(contrastRatio('#fff', '#000')).toBeCloseTo(contrastRatio('#000000', '#ffffff'), 5);
  });

  it('rejects unsupported formats', () => {
    expect(() => relativeLuminance('red')).toThrow();
  });
});

describe.each(Object.values(themes))('theme "$name" readability', (theme) => {
  const c = theme.colors;
  const ratings: Rating[] = ['again', 'hard', 'good', 'easy'];
  const pairs: [string, string, string][] = [
    ['text.primary on background', c.text.primary, c.background],
    ['text.primary on surface', c.text.primary, c.surface],
    ['text.primary on surfaceAlt', c.text.primary, c.surfaceAlt],
    ['text.secondary on background', c.text.secondary, c.background],
    ['text.secondary on surface', c.text.secondary, c.surface],
    ['text.muted on background', c.text.muted, c.background],
    ['text.muted on surface', c.text.muted, c.surface],
    ['text.inverse on text.primary', c.text.inverse, c.text.primary],
    ['onPrimary on primary', c.onPrimary, c.primary],
    ['primary on surface', c.primary, c.surface],
    ['onSecondary on secondary', c.onSecondary, c.secondary],
    ['onSuccess on success', c.onSuccess, c.success],
    ['onDanger on danger', c.onDanger, c.danger],
    ['danger on background', c.danger, c.background],
    ['danger on surface', c.danger, c.surface],
    ['success on background', c.success, c.background],
    ['success on surface', c.success, c.surface],
    ['text.warning on background', c.text.warning, c.background],
    ['text.warning on surface', c.text.warning, c.surface],
    ['onWarning on warning', c.onWarning, c.warning],
    ...c.difficulty.flatMap((color, i): [string, string, string][] => [
      [`difficulty[${i}] on surface`, color, c.surface],
      [`difficulty[${i}] on background`, color, c.background],
    ]),
    ...ratings.map((r): [string, string, string] => [
      `onRating.${r} on rating.${r}`,
      c.onRating[r],
      c.rating[r],
    ]),
  ];

  it.each(pairs)('%s has contrast ≥ 4.5', (_label, foreground, background) => {
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });
});
