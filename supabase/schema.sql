-- chaos gallery accounts: one profile row per signed-in player. Run in the Supabase SQL editor (safe to run again).
-- Each player can read and write only their own row; game data never comes here.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 24),
  -- A small square image as a data: URL (the app shrinks avatars to 96 px, a few KB).
  avatar text check (avatar is null or (avatar like 'data:image/%' and char_length(avatar) <= 200000)),
  -- The player's other preferences (host settings, brushes, palette, theme…): this browser's storage keys and values.
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object' and octet_length(config::text) <= 100000),
  updated_at timestamptz not null default now()
);

-- For tables created before preferences were saved.
alter table public.profiles add column if not exists config jsonb not null default '{}'::jsonb
  check (jsonb_typeof(config) = 'object' and octet_length(config::text) <= 100000);

alter table public.profiles enable row level security;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "create own profile" on public.profiles;
create policy "create own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

grant select, insert, update on public.profiles to authenticated;
