-- Fix duplicate index warnings from Supabase linter.
-- Keep:
--   - idx_notifications_created_at_desc
--   - idx_orders_order_id_btree
-- Drop:
--   - idx_notifications_created_at
--   - idx_orders_order_id

DROP INDEX IF EXISTS public.idx_notifications_created_at;
DROP INDEX IF EXISTS public.idx_orders_order_id;
