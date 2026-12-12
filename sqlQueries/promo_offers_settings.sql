-- promo_offers_settings.sql
-- Purpose: single-row global Promo Codes / Offers For You auto-scroll setting

create extension if not exists pgcrypto;

create table if not exists public.promo_offers_settings (
  id uuid primary key default gen_random_uuid(),
  singleton_key boolean not null default true,
  auto_scroll boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promo_offers_settings_singleton_key_check check (singleton_key = true)
);

create unique index if not exists promo_offers_settings_singleton_idx
on public.promo_offers_settings (singleton_key);

create or replace function public.set_promo_offers_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_promo_offers_settings_updated_at on public.promo_offers_settings;
create trigger trg_promo_offers_settings_updated_at
before update on public.promo_offers_settings
for each row
execute function public.set_promo_offers_settings_updated_at();

alter table public.promo_offers_settings enable row level security;

drop policy if exists "promo_offers_settings_select_authenticated" on public.promo_offers_settings;
create policy "promo_offers_settings_select_authenticated"
on public.promo_offers_settings
for select
to authenticated
using (true);

drop policy if exists "promo_offers_settings_insert_authenticated" on public.promo_offers_settings;
create policy "promo_offers_settings_insert_authenticated"
on public.promo_offers_settings
for insert
to authenticated
with check (true);

drop policy if exists "promo_offers_settings_update_authenticated" on public.promo_offers_settings;
create policy "promo_offers_settings_update_authenticated"
on public.promo_offers_settings
for update
to authenticated
using (true)
with check (true);

drop policy if exists "promo_offers_settings_delete_authenticated" on public.promo_offers_settings;
create policy "promo_offers_settings_delete_authenticated"
on public.promo_offers_settings
for delete
to authenticated
using (true);

insert into public.promo_offers_settings (singleton_key, auto_scroll)
values (true, false)
on conflict (singleton_key) do nothing;

drop policy if exists "promo_offers_settings_select_public" on public.promo_offers_settings;
create policy "promo_offers_settings_select_public"
on public.promo_offers_settings
for select
to public
using (true);
