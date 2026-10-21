import type { Session, SupabaseClient } from '@supabase/supabase-js';

export type AuthError = 'invalidEmail' | 'invalidCode' | 'rateLimited' | 'network' | 'unknown';
export type AuthResult = { ok: true } | { ok: false; error: AuthError };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^\d{6,10}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL.test(email.trim());
}

/** Maps a Supabase / network error to what we tell the user. */
export function authErrorKind(error: unknown): AuthError {
  const { status, code, message } = (error ?? {}) as {
    status?: number;
    code?: string;
    message?: string;
  };
  const text = `${code ?? ''} ${message ?? ''}`.toLowerCase();
  if (status === 429 || text.includes('rate limit') || text.includes('over_email_send_rate')) {
    return 'rateLimited';
  }
  if (
    text.includes('otp') ||
    text.includes('expired') ||
    text.includes('invalid') ||
    status === 403
  ) {
    return 'invalidCode';
  }
  if (text.includes('network') || text.includes('fetch') || text.includes('timeout')) {
    return 'network';
  }
  return 'unknown';
}

const fail = (error: unknown): AuthResult => ({ ok: false, error: authErrorKind(error) });

/**
 * Passwordless sign-in with a code sent by email (no deep link needed, works in Expo Go).
 * The Supabase "Magic Link" email template must include `{{ .Token }}` (docs/CLOUD.md).
 */
export function createAuth(client: SupabaseClient) {
  return {
    async sendCode(email: string): Promise<AuthResult> {
      if (!isValidEmail(email)) return { ok: false, error: 'invalidEmail' };
      try {
        const { error } = await client.auth.signInWithOtp({
          email: email.trim(),
          options: { shouldCreateUser: true },
        });
        return error ? fail(error) : { ok: true };
      } catch (error) {
        return fail(error);
      }
    },

    async verifyCode(email: string, code: string): Promise<AuthResult> {
      const token = code.replace(/\s/g, '');
      if (!CODE.test(token)) return { ok: false, error: 'invalidCode' };
      try {
        const { data, error } = await client.auth.verifyOtp({
          email: email.trim(),
          token,
          type: 'email',
        });
        if (error) return fail(error);
        return data.session ? { ok: true } : { ok: false, error: 'invalidCode' };
      } catch (error) {
        return fail(error);
      }
    },

    /** Signs out on this device only; local words stay. */
    async signOut(): Promise<void> {
      await client.auth.signOut({ scope: 'local' });
    },

    /** Deletes the account and its cloud copy (server function), then signs out locally. */
    async deleteAccount(): Promise<AuthResult> {
      try {
        const { error } = await client.rpc('delete_my_account');
        if (error) return fail(error);
        await client.auth.signOut({ scope: 'local' });
        return { ok: true };
      } catch (error) {
        return fail(error);
      }
    },

    async getSession(): Promise<Session | null> {
      const { data } = await client.auth.getSession();
      return data.session;
    },

    onChange(listener: (session: Session | null) => void): () => void {
      const { data } = client.auth.onAuthStateChange((_event, session) => listener(session));
      return () => data.subscription.unsubscribe();
    },
  };
}

export type Auth = ReturnType<typeof createAuth>;
