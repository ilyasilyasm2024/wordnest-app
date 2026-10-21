-- AI assist (Step 5.3): per-user daily quota, counted by the ai-assist Edge Function.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  count integer not null default 0,
  primary key (user_id, day)
);
-- No policies: nobody reads or writes it directly; only through ai_take_quota().
alter table public.ai_usage enable row level security;

-- Counts one use today for the calling user; false once over the limit.
create or replace function public.ai_take_quota(daily_limit integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare used integer;
begin
  if auth.uid() is null then
    return false;
  end if;
  insert into public.ai_usage (user_id, day, count) values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count into used;
  return used <= daily_limit;
end;
$$;
revoke all on function public.ai_take_quota(integer) from public, anon;
grant execute on function public.ai_take_quota(integer) to authenticated;
