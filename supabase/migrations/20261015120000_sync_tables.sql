-- WordNest cloud schema: a per-user mirror of the local syncable tables.
-- Run in Supabase → SQL Editor (or `supabase db push`). Safe to read top to bottom:
--   * every table has Row Level Security: a user only ever sees and writes their own rows;
--   * `rev` is a global change counter used by the app to pull "what changed since last time";
--   * `updated_at` (ms since epoch, set by the app) decides conflicts: last write wins;
--   * `purged` marks rows deleted on a device (tags, tag links), so other devices delete them too.
-- Images are not uploaded (they stay on the phone that added them).

create sequence if not exists public.sync_rev;

create table public.decks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  description text,
  source_lang text not null,
  target_lang text not null,
  color text,
  new_cards_per_day integer not null default 20,
  study_direction text not null default 'forward',
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  purged boolean not null default false,
  rev bigint not null default nextval('public.sync_rev'),
  primary key (user_id, id)
);

create table public.cards (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  deck_id text not null,
  term text not null,
  translation text not null,
  transcription text,
  example text,
  example_translation text,
  notes text,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  purged boolean not null default false,
  rev bigint not null default nextval('public.sync_rev'),
  primary key (user_id, id)
);

-- One scheduling row per card and direction (local row ids differ per device).
create table public.card_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id text not null,
  direction text not null,
  state text not null,
  ease_factor double precision not null,
  interval_days double precision not null,
  repetitions integer not null,
  lapses integer not null,
  due_at bigint not null,
  last_reviewed_at bigint,
  created_at bigint not null,
  updated_at bigint not null,
  purged boolean not null default false,
  rev bigint not null default nextval('public.sync_rev'),
  primary key (user_id, card_id, direction)
);

-- Append-only history: rows are never updated, so there are no conflicts.
create table public.review_logs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  card_id text not null,
  direction text not null,
  mode text not null,
  rating text not null,
  reviewed_at bigint not null,
  prev_interval_days double precision not null,
  new_interval_days double precision not null,
  duration_ms integer not null default 0,
  updated_at bigint not null,
  purged boolean not null default false,
  rev bigint not null default nextval('public.sync_rev'),
  primary key (user_id, id)
);

-- No unique name here: two phones may create the same tag offline; the app merges them.
create table public.tags (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  color text,
  created_at bigint not null,
  updated_at bigint not null,
  purged boolean not null default false,
  rev bigint not null default nextval('public.sync_rev'),
  primary key (user_id, id)
);

create table public.card_tags (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id text not null,
  tag_id text not null,
  updated_at bigint not null,
  purged boolean not null default false,
  rev bigint not null default nextval('public.sync_rev'),
  primary key (user_id, card_id, tag_id)
);

-- New revision on every write; an older write never overwrites a newer one (last write wins).
create or replace function public.sync_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.rev := nextval('public.sync_rev');
  return new;
end;
$$;

-- Row Level Security on every table (written out so the Supabase SQL editor sees it).
alter table public.decks enable row level security;
alter table public.cards enable row level security;
alter table public.card_progress enable row level security;
alter table public.review_logs enable row level security;
alter table public.tags enable row level security;
alter table public.card_tags enable row level security;

-- Triggers, indexes and the own-rows policy for each table.
do $$
declare t text;
begin
  foreach t in array array['decks', 'cards', 'card_progress', 'review_logs', 'tags', 'card_tags'] loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.sync_stamp()', t || '_sync_stamp', t);
    execute format('create index %I on public.%I (user_id, rev)', t || '_user_rev_idx', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t || '_own_rows', t
    );
  end loop;
end;
$$;

-- Settings → Delete account: removes the user; their rows go with it (on delete cascade).
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
