import { startOfLocalDay } from '../dates';

describe('startOfLocalDay', () => {
  it('returns local midnight of the same day', () => {
    const date = new Date(2026, 0, 15, 17, 45, 12, 345);
    const start = startOfLocalDay(date);
    expect([start.getFullYear(), start.getMonth(), start.getDate()]).toEqual([2026, 0, 15]);
    expect([
      start.getHours(),
      start.getMinutes(),
      start.getSeconds(),
      start.getMilliseconds(),
    ]).toEqual([0, 0, 0, 0]);
  });

  it('does not mutate its input', () => {
    const date = new Date(2026, 0, 15, 17);
    startOfLocalDay(date);
    expect(date.getHours()).toBe(17);
  });
});
