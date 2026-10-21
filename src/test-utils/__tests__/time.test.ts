import { FIXED_NOW, fixedNow } from '../time';

describe('fixedNow', () => {
  it('returns a copy, so mutating it never leaks between tests', () => {
    const now = fixedNow();
    now.setFullYear(2000);
    expect(fixedNow().getTime()).toBe(FIXED_NOW.getTime());
  });

  it('applies an offset in milliseconds', () => {
    expect(fixedNow(60_000).getTime() - FIXED_NOW.getTime()).toBe(60_000);
  });
});
