-- Share a deck by link (Step 5.4). The sender must be signed in; anyone with the link can read
-- that one package (the id is a random UUID), but nobody can list shared decks.
create table public.shared_decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  package jsonb not null check (octet_length(package::text) < 2000000),
  created_at timestamptz not null default now()
);
alter table public.shared_decks enable row level security;
create policy shared_decks_insert_own on public.shared_decks for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy shared_decks_delete_own on public.shared_decks for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Reading goes only through this function, by exact id.
create or replace function public.get_shared_deck(share_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select package from public.shared_decks where id = share_id;
$$;
revoke all on function public.get_shared_deck(uuid) from public;
grant execute on function public.get_shared_deck(uuid) to anon, authenticated;
