import { cardStatus } from '../status';

describe('cardStatus', () => {
  it.each([
    [{ state: 'new', intervalDays: 0 }, 'new'],
    [{ state: 'learning', intervalDays: 0 }, 'learning'],
    [{ state: 'relearning', intervalDays: 0 }, 'learning'],
    [{ state: 'review', intervalDays: 20 }, 'learning'],
    [{ state: 'review', intervalDays: 21 }, 'mastered'],
    [{ state: 'review', intervalDays: 400 }, 'mastered'],
  ] as const)('%j → %s', (progress, expected) => {
    expect(cardStatus(progress)).toBe(expected);
  });
});
