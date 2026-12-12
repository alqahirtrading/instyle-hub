-- Fix remaining database security warnings:
-- - function_search_path_mutable
-- - rls_policy_always_true
-- - extension_in_public (pg_trgm)

-- 1) Set stable search_path for warned public functions.
DO $$
DECLARE
  fn record;
  warned_functions text[] := ARRAY[
    'update_promo_codes_updated_at',
    'update_urgent_delivery_updated_at_column',
    'update_platform_fee_updated_at_column',
    'set_order_completed_at',
    'update_product_ratings',
    'update_product_ratings_trigger',
    'update_refund_requests_updated_at',
    'update_invoices_updated_at_column',
    'get_product_name_prefix',
    'update_promotion_sections_updated_at_column',
    'is_invoice_overdue',
    'set_invoice_order_identifier',
    'update_product_quantity',
    'decrement_product_quantity_for_order',
    'update_device_tokens_updated_at_column',
    'set_updated_at',
    'update_categories_updated_at_column',
    'update_products_updated_at_column',
    'get_merchant_prefix',
    'set_refund_request_item_amounts',
    'generate_order_number',
    'get_trade_license_suffix',
    'increment_product_quantity',
    'decrement_product_quantity',
    'check_product_availability',
    'get_low_stock_products',
    'update_notifications_updated_at',
    'cleanup_old_notifications',
    'update_invoices_updated_at',
    'set_refund_request_order_identifier',
    'update_delivery_price_tiers_updated_at',
    'update_homepage_sections_updated_at_column',
    'decrement_product_and_variant_quantities_for_order',
    'update_order_items_updated_at',
    'generate_invoice_number',
    'calculate_invoice_amount',
    'ensure_single_default_address',
    'update_device_tokens_updated_at',
    'cleanup_inactive_device_tokens',
    'validate_ifsc_code',
    'update_bank_details_updated_at',
    'get_formatted_bank_details',
    'update_banners_updated_at_column',
    'restore_product_and_variant_quantities_for_cancelled_order',
    'update_subcategories_updated_at_column',
    'update_refund_request_totals',
    'calculate_invoice_amount_for_merchant',
    'update_overdue_invoices',
    'update_delivery_drivers_updated_at',
    'update_promote_products_updated_at_column',
    'update_minimum_order_updated_at_column',
    'update_order_item_status',
    'process_order_item_return',
    'get_order_summary_with_products',
    'update_reviews_updated_at',
    'update_normal_delivery_time_updated_at_column',
    'has_product_stock',
    'update_product_variants_updated_at_column',
    'get_product_total_quantity',
    'update_center_point_updated_at',
    'update_updated_at_column',
    'decrement_variant_quantity',
    'get_store_name_prefix',
    'generate_order_id',
    'generate_product_sku'
  ];
BEGIN
  FOR fn IN
    SELECT
      n.nspname AS schema_name,
      p.proname AS function_name,
      pg_get_function_identity_arguments(p.oid) AS identity_args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY(warned_functions)
  LOOP
    EXECUTE format(
      'ALTER FUNCTION %I.%I(%s) SET search_path = public',
      fn.schema_name,
      fn.function_name,
      fn.identity_args
    );
  END LOOP;
END $$;

-- 2) Replace permissive policies (true) with guarded expressions.

-- public.admin
DROP POLICY IF EXISTS "Admins can insert admin records" ON public.admin;
DROP POLICY IF EXISTS "Admins can update admin records" ON public.admin;
DROP POLICY IF EXISTS "Admins can delete admin records" ON public.admin;

CREATE POLICY "Admins can insert admin records"
  ON public.admin
  FOR INSERT
  WITH CHECK (
    auth.role() = 'service_role'
    OR EXISTS (
      SELECT 1
      FROM public.users u
      WHERE u.id = auth.uid()
        AND u.user_type = 'admin'
    )
  );

CREATE POLICY "Admins can update admin records"
  ON public.admin
  FOR UPDATE
  USING (
    auth.role() = 'service_role'
    OR EXISTS (
      SELECT 1
      FROM public.users u
      WHERE u.id = auth.uid()
        AND u.user_type = 'admin'
    )
  )
  WITH CHECK (
    auth.role() = 'service_role'
    OR EXISTS (
      SELECT 1
      FROM public.users u
      WHERE u.id = auth.uid()
        AND u.user_type = 'admin'
    )
  );

CREATE POLICY "Admins can delete admin records"
  ON public.admin
  FOR DELETE
  USING (
    auth.role() = 'service_role'
    OR EXISTS (
      SELECT 1
      FROM public.users u
      WHERE u.id = auth.uid()
        AND u.user_type = 'admin'
    )
  );

-- public.device_tokens
DROP POLICY IF EXISTS "System can manage device tokens" ON public.device_tokens;

CREATE POLICY "System can manage device tokens"
  ON public.device_tokens
  FOR ALL
  USING (
    auth.role() = 'service_role'
    OR user_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.users u
      WHERE u.id = auth.uid()
        AND u.user_type = 'admin'
    )
  )
  WITH CHECK (
    auth.role() = 'service_role'
    OR user_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.users u
      WHERE u.id = auth.uid()
        AND u.user_type = 'admin'
    )
  );

-- public.invoices
DROP POLICY IF EXISTS "System can create invoices" ON public.invoices;
DROP POLICY IF EXISTS "System can update invoices" ON public.invoices;

CREATE POLICY "System can create invoices"
  ON public.invoices
  FOR INSERT
  WITH CHECK (
    auth.role() = 'service_role'
    OR merchant_id = auth.uid()
  );

CREATE POLICY "System can update invoices"
  ON public.invoices
  FOR UPDATE
  USING (
    auth.role() = 'service_role'
    OR merchant_id = auth.uid()
  )
  WITH CHECK (
    auth.role() = 'service_role'
    OR merchant_id = auth.uid()
  );

-- 3) Move pg_trgm extension out of public if installed there.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_extension e
    JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'pg_trgm'
      AND n.nspname = 'public'
  ) THEN
    CREATE SCHEMA IF NOT EXISTS extensions;
    ALTER EXTENSION pg_trgm SET SCHEMA extensions;
  END IF;
END $$;
