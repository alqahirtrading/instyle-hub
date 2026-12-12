-- spotlight_settings.sql
-- Purpose: single-row global In the Spotlight auto-scroll setting

create extension if not exists pgcrypto;

create table if not exists public.spotlight_settings (
  id uuid primary key default gen_random_uuid(),
  singleton_key boolean not null default true,
  auto_scroll boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint spotlight_settings_singleton_key_check check (singleton_key = true)
);

create unique index if not exists spotlight_settings_singleton_idx
on public.spotlight_settings (singleton_key);

create or replace function public.set_spotlight_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_spotlight_settings_updated_at on public.spotlight_settings;
create trigger trg_spotlight_settings_updated_at
before update on public.spotlight_settings
for each row
execute function public.set_spotlight_settings_updated_at();

alter table public.spotlight_settings enable row level security;

drop policy if exists "spotlight_settings_select_authenticated" on public.spotlight_settings;
create policy "spotlight_settings_select_authenticated"
on public.spotlight_settings
for select
to authenticated
using (true);

drop policy if exists "spotlight_settings_insert_authenticated" on public.spotlight_settings;
create policy "spotlight_settings_insert_authenticated"
on public.spotlight_settings
for insert
to authenticated
with check (true);

drop policy if exists "spotlight_settings_update_authenticated" on public.spotlight_settings;
create policy "spotlight_settings_update_authenticated"
on public.spotlight_settings
for update
to authenticated
using (true)
with check (true);

drop policy if exists "spotlight_settings_delete_authenticated" on public.spotlight_settings;
create policy "spotlight_settings_delete_authenticated"
on public.spotlight_settings
for delete
to authenticated
using (true);

insert into public.spotlight_settings (singleton_key, auto_scroll)
values (true, false)
on conflict (singleton_key) do nothing;

-- Allow mobile app (including anon) to read the auto-scroll flag
drop policy if exists "spotlight_settings_select_public" on public.spotlight_settings;
create policy "spotlight_settings_select_public"
on public.spotlight_settings
for select
to public
using (true);
