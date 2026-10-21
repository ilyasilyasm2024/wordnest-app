import { readCloudConfig } from '../cloudConfig';

describe('readCloudConfig', () => {
  it('is null without config (offline-only build)', () => {
    expect(readCloudConfig(undefined, undefined)).toBeNull();
    expect(readCloudConfig('https://x.supabase.co', ' ')).toBeNull();
    expect(readCloudConfig('', 'key')).toBeNull();
  });

  it('requires an https URL', () => {
    expect(readCloudConfig('http://x.supabase.co', 'key')).toBeNull();
  });

  it('trims the values', () => {
    expect(readCloudConfig(' https://x.supabase.co ', ' sb_publishable_1 ')).toEqual({
      url: 'https://x.supabase.co',
      key: 'sb_publishable_1',
    });
  });
});
