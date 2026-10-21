import { themes } from '@/theme';

import { deckColor } from '../color';

describe('deckColor', () => {
  it('maps a stored index to the theme deck color', () => {
    expect(deckColor(themes.light, '3')).toBe(themes.light.colors.deckColors[3]);
    expect(deckColor(themes.dark, '0')).toBe(themes.dark.colors.deckColors[0]);
  });

  it.each([null, undefined, '', 'abc', '99', '1.5'])('falls back to primary for %j', (value) => {
    expect(deckColor(themes.light, value)).toBe(themes.light.colors.primary);
  });
});
