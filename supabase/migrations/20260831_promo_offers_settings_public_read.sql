create or replace function public.get_promo_offers_auto_scroll()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select auto_scroll
      from public.promo_offers_settings
      where singleton_key = true
      limit 1
    ),
    false
  );
$$;

revoke all on function public.get_promo_offers_auto_scroll() from public;
grant execute on function public.get_promo_offers_auto_scroll() to anon, authenticated;
