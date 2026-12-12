-- Add missing covering indexes for foreign keys reported by Supabase linter.

CREATE INDEX IF NOT EXISTS idx_homepage_sections_category_id
ON public.homepage_sections(category_id);

CREATE INDEX IF NOT EXISTS idx_homepage_sections_merchant_id
ON public.homepage_sections(merchant_id);

CREATE INDEX IF NOT EXISTS idx_notifications_sent_by
ON public.notifications(sent_by);

CREATE INDEX IF NOT EXISTS idx_orders_delivery_address_id
ON public.orders(delivery_address_id);

CREATE INDEX IF NOT EXISTS idx_promo_codes_created_by
ON public.promo_codes(created_by);
