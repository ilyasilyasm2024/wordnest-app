-- Reports of AI-generated content (Google Play AI-generated content policy): anyone using the app
-- can flag a suggestion as offensive or wrong. Insert-only: nobody can read reports through the
-- API; you see them in the dashboard (Table Editor → ai_reports).
create table public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  reason text not null check (reason in ('offensive', 'wrong')),
  action text not null check (char_length(action) <= 40),
  input text not null check (char_length(input) <= 500),
  output text not null check (char_length(output) <= 2000),
  app_version text check (char_length(app_version) <= 20)
);
alter table public.ai_reports enable row level security;
create policy ai_reports_insert on public.ai_reports for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
