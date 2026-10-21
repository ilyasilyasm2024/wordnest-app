// Supabase Edge Function (Deno). Deploy: `supabase functions deploy ai-assist`
// Secrets choose the model provider (see providers.ts and docs/CLOUD.md): Claude by default,
// or any OpenAI-compatible API (Grok, Gemini, Groq, OpenRouter…). Keys never leave the server;
// the app only sends the user's JWT.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { handle } from './handler.ts';
import { callProvider, providerFromEnv } from './providers.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const userClient = (authorization: string) =>
  createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const body = await request.json().catch(() => null);
  const reply = await handle(request.headers.get('Authorization'), body, {
    getUserId: async (authorization) => {
      const { data } = await userClient(authorization).auth.getUser();
      return data.user?.id ?? null;
    },
    takeQuota: async (authorization, limit) => {
      const { data, error } = await userClient(authorization).rpc('ai_take_quota', {
        daily_limit: limit,
      });
      if (error) throw error;
      return data === true;
    },
    callModel: async (prompt) => {
      const provider = providerFromEnv((name) => Deno.env.get(name));
      if (!provider) throw new Error('AI provider is not configured');
      return callProvider(provider, prompt, fetch);
    },
  });
  return new Response(JSON.stringify(reply.body), {
    status: reply.status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
});
