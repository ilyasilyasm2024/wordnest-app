import { formatInterval } from '../format';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('formatInterval', () => {
  it.each([
    [0, 1, 'minute'],
    [30_000, 1, 'minute'],
    [MIN, 1, 'minute'],
    [5.5 * MIN, 6, 'minute'],
    [10 * MIN, 10, 'minute'],
    [59 * MIN, 59, 'minute'],
    [HOUR, 1, 'hour'],
    [90 * MIN, 1.5, 'hour'],
    [23 * HOUR, 23, 'hour'],
    [DAY, 1, 'day'],
    [4 * DAY, 4, 'day'],
    [29 * DAY, 29, 'day'],
    [45 * DAY, 1.5, 'month'],
    [300 * DAY, 10, 'month'],
    [365 * DAY, 1, 'year'],
    [730 * DAY, 2, 'year'],
  ])('%i ms → %f %s', (ms, value, unit) => {
    expect(formatInterval(ms)).toEqual({ value, unit });
  });

  it('treats negative delays as now', () => {
    expect(formatInterval(-5000)).toEqual({ value: 1, unit: 'minute' });
  });
});
