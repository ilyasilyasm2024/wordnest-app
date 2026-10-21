import { backoffMs, canonicalTagId, decide } from '../merge';

const remote = (updated_at: number, purged = false) => ({ updated_at, purged });

describe('decide (last write wins)', () => {
  it('takes a server row nobody changed here', () => {
    expect(decide(remote(100), { exists: false })).toBe('apply');
    expect(decide(remote(100), { exists: true })).toBe('apply');
  });

  it('keeps a newer local change', () => {
    expect(decide(remote(100), { exists: true, pendingAt: 101 })).toBe('skip');
  });

  it('takes a newer server change over an older local one', () => {
    expect(decide(remote(101), { exists: true, pendingAt: 100 })).toBe('apply');
  });

  it('equal times: the server wins (deterministic, every phone ends up the same)', () => {
    expect(decide(remote(100), { exists: true, pendingAt: 100 })).toBe('apply');
  });

  it('delete vs edit: the later one wins', () => {
    expect(decide(remote(200, true), { exists: true, pendingAt: 100 })).toBe('delete');
    expect(decide(remote(100, true), { exists: true, pendingAt: 200 })).toBe('skip');
    expect(decide(remote(100, true), { exists: true })).toBe('delete');
  });

  it('a deletion of something we never had is ignored', () => {
    expect(decide(remote(100, true), { exists: false })).toBe('skip');
  });
});

describe('tags with the same name', () => {
  it('keep the smallest id, whichever side asks', () => {
    expect(canonicalTagId('a', 'b')).toBe('a');
    expect(canonicalTagId('b', 'a')).toBe('a');
  });
});

describe('backoff', () => {
  it('doubles from 5 s up to 10 min', () => {
    expect([0, 1, 2, 3, 4].map(backoffMs)).toEqual([0, 5000, 10000, 20000, 40000]);
    expect(backoffMs(20)).toBe(600000);
  });
});
