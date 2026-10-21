-- App update check: the app reads this on start. Change the versions in the Table Editor:
--   latest_version: newest version on the store → "Update available" (the user can choose Later);
--   min_version: oldest version still allowed → older apps must update to continue.
-- Readable by everyone (no personal data); only you can change it (dashboard / service role).
create table public.app_config (
  platform text primary key check (platform in ('android', 'ios')),
  latest_version text not null,
  min_version text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_config enable row level security;
create policy app_config_read on public.app_config for select to anon, authenticated using (true);

insert into public.app_config (platform, latest_version, min_version)
values ('android', '1.1.0', '1.0.0'), ('ios', '1.1.0', '1.0.0')
on conflict (platform) do nothing;
