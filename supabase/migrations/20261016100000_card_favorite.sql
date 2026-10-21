-- Favorite words (word notifications can show only them). Synced like the other card fields.
alter table public.cards add column if not exists is_favorite boolean not null default false;
