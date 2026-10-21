import type { SupabaseClient } from '@supabase/supabase-js';

import { fetchVersionPolicy } from '../check';
import { compareVersions, isVersion, updateStatus } from '../version';

describe('versions', () => {
  it('compares numerically, part by part', () => {
    expect(compareVersions('1.10.0', '1.9.9')).toBe(1);
    expect(compareVersions('1.1', '1.1.0')).toBe(0);
    expect(compareVersions('1.0.9', '1.1.0')).toBe(-1);
    expect(compareVersions('2.0.0', '1.99.99')).toBe(1);
  });

  it('recognises version strings', () => {
    expect(isVersion('1.2.3')).toBe(true);
    expect(isVersion('1.2.3-beta')).toBe(false);
    expect(isVersion(3)).toBe(false);
  });

  it('decides between none, optional and required', () => {
    const policy = { latest: '1.2.0', min: '1.1.0' };
    expect(updateStatus('1.0.5', policy)).toBe('required');
    expect(updateStatus('1.1.0', policy)).toBe('optional');
    expect(updateStatus('1.2.0', policy)).toBe('none');
    expect(updateStatus('1.3.0', policy)).toBe('none');
  });

  it('"Later" silences the optional prompt for that version only', () => {
    expect(updateStatus('1.1.0', { latest: '1.2.0', min: '1.0.0' }, '1.2.0')).toBe('none');
    expect(updateStatus('1.1.0', { latest: '1.3.0', min: '1.0.0' }, '1.2.0')).toBe('optional');
    expect(updateStatus('1.0.0', { latest: '1.3.0', min: '1.1.0' }, '1.3.0')).toBe('required');
  });
});

describe('fetchVersionPolicy', () => {
  const client = (result: unknown) =>
    ({
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: async () => result }) }),
      }),
    }) as unknown as SupabaseClient;

  it('reads the platform row', async () => {
    expect(
      await fetchVersionPolicy(
        client({ data: { latest_version: '1.2.0', min_version: '1.0.0' }, error: null }),
        'android',
      ),
    ).toEqual({ latest: '1.2.0', min: '1.0.0' });
  });

  it('is null when there is nothing usable (offline, no row, bad values, no cloud)', async () => {
    expect(await fetchVersionPolicy(null, 'android')).toBeNull();
    expect(await fetchVersionPolicy(client({ data: null, error: null }), 'android')).toBeNull();
    expect(
      await fetchVersionPolicy(client({ data: null, error: { message: 'x' } }), 'android'),
    ).toBeNull();
    expect(
      await fetchVersionPolicy(
        client({ data: { latest_version: 'new', min_version: '1' }, error: null }),
        'android',
      ),
    ).toBeNull();
    const throwing = {
      from: () => {
        throw new TypeError('Network request failed');
      },
    } as unknown as SupabaseClient;
    expect(await fetchVersionPolicy(throwing, 'android')).toBeNull();
  });
});
