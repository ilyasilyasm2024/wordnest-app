import { flattenColors } from '../flattenColors';
import { themes } from '../themes';

const tokenPaths = (name: keyof typeof themes) =>
  flattenColors(themes[name].colors).map(([path]) => path);

describe.each(Object.keys(themes) as (keyof typeof themes)[])('theme "%s"', (name) => {
  const theme = themes[name];

  it('defines every color token that the light theme defines', () => {
    expect(tokenPaths(name)).toEqual(tokenPaths('light'));
  });

  it('has no empty color values', () => {
    for (const [path, value] of flattenColors(theme.colors)) {
      expect({ path, value }).toEqual({ path, value: expect.stringMatching(/\S/) });
    }
  });

  it('offers deck colors', () => {
    expect(theme.colors.deckColors.length).toBeGreaterThanOrEqual(6);
  });

  it('has a name matching its registry key', () => {
    expect(theme.name).toBe(name);
  });
});
