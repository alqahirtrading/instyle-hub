-- banner_settings.sql
-- Purpose: single-row global banner speed settings

-- ------------------------------------------------------------
-- 1) Prerequisites
-- ------------------------------------------------------------
create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 2) Table definition
-- Fields:
-- - id: UUID primary key
-- - singleton_key: always true (used to enforce one row only)
-- - speed_seconds: global banner speed in seconds (>= 1)
-- - is_active: optional active flag
-- - created_at / updated_at: timestamps
-- ------------------------------------------------------------
create table if not exists public.banner_settings (
  id uuid primary key default gen_random_uuid(),
  singleton_key boolean not null default true,
  speed_seconds integer not null check (speed_seconds >= 1),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint banner_settings_singleton_key_check check (singleton_key = true)
);

-- Enforce one row only
create unique index if not exists banner_settings_singleton_idx
on public.banner_settings (singleton_key);

-- ------------------------------------------------------------
-- 3) Auto-update updated_at
-- ------------------------------------------------------------
create or replace function public.set_banner_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_banner_settings_updated_at on public.banner_settings;
create trigger trg_banner_settings_updated_at
before update on public.banner_settings
for each row
execute function public.set_banner_settings_updated_at();

-- ------------------------------------------------------------
-- 4) RLS policies (authenticated users)
-- ------------------------------------------------------------
alter table public.banner_settings enable row level security;

drop policy if exists "banner_settings_select_authenticated" on public.banner_settings;
create policy "banner_settings_select_authenticated"
on public.banner_settings
for select
to authenticated
using (true);

drop policy if exists "banner_settings_insert_authenticated" on public.banner_settings;
create policy "banner_settings_insert_authenticated"
on public.banner_settings
for insert
to authenticated
with check (true);

drop policy if exists "banner_settings_update_authenticated" on public.banner_settings;
create policy "banner_settings_update_authenticated"
on public.banner_settings
for update
to authenticated
using (true)
with check (true);

drop policy if exists "banner_settings_delete_authenticated" on public.banner_settings;
create policy "banner_settings_delete_authenticated"
on public.banner_settings
for delete
to authenticated
using (true);

-- ------------------------------------------------------------
-- 5) Seed one default row (run once)
-- ------------------------------------------------------------
insert into public.banner_settings (singleton_key, speed_seconds, is_active)
values (true, 5, true)
on conflict (singleton_key) do nothing;

-- ------------------------------------------------------------
-- 6) Operational queries
-- ------------------------------------------------------------
-- Read current global setting
-- select id, speed_seconds, is_active, created_at, updated_at
-- from public.banner_settings
-- where singleton_key = true;

-- Update existing single row by known id
-- update public.banner_settings
-- set speed_seconds = 7, is_active = true
-- where id = '3c42e792-e3cb-4a83-9a99-8e1f8948b4c6';

-- Update existing single row by singleton key
-- update public.banner_settings
-- set speed_seconds = 7, is_active = true
-- where singleton_key = true;
