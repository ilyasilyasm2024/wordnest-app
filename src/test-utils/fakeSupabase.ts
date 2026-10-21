import type { Session, SupabaseClient } from '@supabase/supabase-js';

type Listener = (event: string, session: Session | null) => void;

/** A Supabase client double for auth tests: a session in memory and jest.fn() methods. */
export function fakeSupabase(initial: Session | null = null) {
  let session = initial;
  const listeners = new Set<Listener>();
  const emit = (next: Session | null) => {
    session = next;
    listeners.forEach((listener) => listener(next ? 'SIGNED_IN' : 'SIGNED_OUT', next));
  };
  const auth = {
    signInWithOtp: jest.fn(async () => ({ data: {}, error: null as unknown })),
    verifyOtp: jest.fn(async ({ email }: { email: string }) => {
      const next = fakeSession(email);
      emit(next);
      return { data: { session: next as Session | null }, error: null as unknown };
    }),
    signOut: jest.fn(async () => {
      emit(null);
      return { error: null };
    }),
    getSession: jest.fn(async () => ({ data: { session } })),
    onAuthStateChange: jest.fn((listener: Listener) => {
      listeners.add(listener);
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    }),
    startAutoRefresh: jest.fn(),
    stopAutoRefresh: jest.fn(),
  };
  const rpc = jest.fn(async () => ({ data: null, error: null as unknown }));
  const functions = {
    invoke: jest.fn(async (_name: string, _options?: { body?: unknown }) => ({
      data: null as unknown,
      error: null as unknown,
    })),
  };
  return {
    auth,
    rpc,
    functions,
    emit,
    client: { auth, rpc, functions } as unknown as SupabaseClient,
  };
}

export function fakeSession(email = 'me@example.com', id = 'user-1'): Session {
  return {
    access_token: 'token',
    refresh_token: 'refresh',
    expires_in: 3600,
    token_type: 'bearer',
    user: { id, email, app_metadata: {}, user_metadata: {}, aud: 'authenticated', created_at: '' },
  } as Session;
}
