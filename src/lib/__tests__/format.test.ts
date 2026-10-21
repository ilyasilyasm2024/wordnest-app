import { formatDuration, formatPercent } from '../format';

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [999, '0:01'],
    [59_000, '0:59'],
    [61_000, '1:01'],
    [600_000, '10:00'],
    [3_600_000, '1:00:00'],
    [3_725_000, '1:02:05'],
    [-5, '0:00'],
  ])('%i ms → %s', (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected);
  });
});

describe('formatPercent', () => {
  it.each([
    [0, '0%'],
    [2 / 3, '67%'],
    [1, '100%'],
  ])('%f → %s', (ratio, expected) => {
    expect(formatPercent(ratio)).toBe(expected);
  });
});
