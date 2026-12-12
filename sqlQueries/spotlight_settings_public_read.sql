-- Allow mobile app to read spotlight auto-scroll without auth session timing issues.
-- Run this in Supabase SQL editor (project: qtblgcipsbemiichpvjq).

create or replace function public.get_spotlight_auto_scroll()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select auto_scroll
      from public.spotlight_settings
      where singleton_key = true
      limit 1
    ),
    false
  );
$$;

revoke all on function public.get_spotlight_auto_scroll() from public;
grant execute on function public.get_spotlight_auto_scroll() to anon, authenticated;

-- Optional: direct table read for anon/authenticated (alternative to RPC above)
drop policy if exists "spotlight_settings_select_public" on public.spotlight_settings;
create policy "spotlight_settings_select_public"
on public.spotlight_settings
for select
to public
using (true);
