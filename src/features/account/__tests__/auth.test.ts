import { fakeSupabase } from '@/test-utils/fakeSupabase';

import { authErrorKind, createAuth, isValidEmail } from '../auth';

describe('authErrorKind', () => {
  it.each([
    [{ status: 429, message: 'Too many' }, 'rateLimited'],
    [{ code: 'over_email_send_rate_limit' }, 'rateLimited'],
    [
      { status: 403, code: 'otp_expired', message: 'Token has expired or is invalid' },
      'invalidCode',
    ],
    [new TypeError('Network request failed'), 'network'],
    [{ message: 'Failed to fetch' }, 'network'],
    [{ status: 500, message: 'boom' }, 'unknown'],
    [undefined, 'unknown'],
  ])('%j → %s', (error, kind) => {
    expect(authErrorKind(error)).toBe(kind);
  });
});

describe('auth service', () => {
  it('validates emails', () => {
    expect(isValidEmail(' me@example.com ')).toBe(true);
    expect(isValidEmail('me@example')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('sends a sign-in code (creating the account if new)', async () => {
    const fake = fakeSupabase();
    expect(await createAuth(fake.client).sendCode(' me@example.com')).toEqual({ ok: true });
    expect(fake.auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'me@example.com',
      options: { shouldCreateUser: true },
    });
  });

  it('does not call the server for an invalid email', async () => {
    const fake = fakeSupabase();
    expect(await createAuth(fake.client).sendCode('nope')).toEqual({
      ok: false,
      error: 'invalidEmail',
    });
    expect(fake.auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it('reports server and network failures', async () => {
    const fake = fakeSupabase();
    fake.auth.signInWithOtp.mockResolvedValueOnce({ data: {}, error: { status: 429 } });
    expect(await createAuth(fake.client).sendCode('me@example.com')).toEqual({
      ok: false,
      error: 'rateLimited',
    });
    fake.auth.signInWithOtp.mockRejectedValueOnce(new TypeError('Network request failed'));
    expect(await createAuth(fake.client).sendCode('me@example.com')).toEqual({
      ok: false,
      error: 'network',
    });
  });

  it('signs in with the code', async () => {
    const fake = fakeSupabase();
    const auth = createAuth(fake.client);
    expect(await auth.verifyCode('me@example.com', '123 456')).toEqual({ ok: true });
    expect(fake.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'me@example.com',
      token: '123456',
      type: 'email',
    });
    expect((await auth.getSession())?.user.email).toBe('me@example.com');
  });

  it('rejects a malformed or wrong code', async () => {
    const fake = fakeSupabase();
    const auth = createAuth(fake.client);
    expect(await auth.verifyCode('me@example.com', '12ab')).toEqual({
      ok: false,
      error: 'invalidCode',
    });
    expect(fake.auth.verifyOtp).not.toHaveBeenCalled();
    fake.auth.verifyOtp.mockResolvedValueOnce({
      data: { session: null },
      error: { status: 403, code: 'otp_expired' },
    });
    expect(await auth.verifyCode('me@example.com', '111111')).toEqual({
      ok: false,
      error: 'invalidCode',
    });
  });

  it('signing out clears the session on this device only', async () => {
    const fake = fakeSupabase();
    const auth = createAuth(fake.client);
    await auth.verifyCode('me@example.com', '123456');
    const seen: (string | null)[] = [];
    const stop = auth.onChange((session) => seen.push(session?.user.email ?? null));
    await auth.signOut();
    expect(fake.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(await auth.getSession()).toBeNull();
    expect(seen).toEqual([null]);
    stop();
  });

  it('deletes the account on the server, then signs out', async () => {
    const fake = fakeSupabase();
    const auth = createAuth(fake.client);
    expect(await auth.deleteAccount()).toEqual({ ok: true });
    expect(fake.rpc).toHaveBeenCalledWith('delete_my_account');
    expect(fake.auth.signOut).toHaveBeenCalled();

    fake.rpc.mockResolvedValueOnce({ data: null, error: { status: 500 } });
    fake.auth.signOut.mockClear();
    expect(await auth.deleteAccount()).toEqual({ ok: false, error: 'unknown' });
    expect(fake.auth.signOut).not.toHaveBeenCalled();
  });
});
