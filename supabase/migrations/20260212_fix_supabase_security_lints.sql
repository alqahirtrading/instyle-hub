-- Resolve Supabase security advisor findings:
-- - policy_exists_rls_disabled / rls_disabled_in_public on promo_codes and cod_allowed_pincodes
-- - security_definer_view on flagged public views

-- 1) Ensure RLS is enabled on affected public tables.
ALTER TABLE IF EXISTS public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cod_allowed_pincodes ENABLE ROW LEVEL SECURITY;

-- 2) Add explicit RLS policies for cod_allowed_pincodes.
-- Public read policy (matches existing app behavior for COD availability checks).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'cod_allowed_pincodes'
      AND policyname = 'Anyone can view COD allowed pincodes'
  ) THEN
    CREATE POLICY "Anyone can view COD allowed pincodes"
      ON public.cod_allowed_pincodes
      FOR SELECT
      USING (true);
  END IF;
END $$;

-- Admin write policies.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'cod_allowed_pincodes'
      AND policyname = 'Admin users can insert COD allowed pincodes'
  ) THEN
    CREATE POLICY "Admin users can insert COD allowed pincodes"
      ON public.cod_allowed_pincodes
      FOR INSERT
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.users
          WHERE users.id = auth.uid()
            AND users.user_type = 'admin'
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'cod_allowed_pincodes'
      AND policyname = 'Admin users can update COD allowed pincodes'
  ) THEN
    CREATE POLICY "Admin users can update COD allowed pincodes"
      ON public.cod_allowed_pincodes
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1
          FROM public.users
          WHERE users.id = auth.uid()
            AND users.user_type = 'admin'
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.users
          WHERE users.id = auth.uid()
            AND users.user_type = 'admin'
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'cod_allowed_pincodes'
      AND policyname = 'Admin users can delete COD allowed pincodes'
  ) THEN
    CREATE POLICY "Admin users can delete COD allowed pincodes"
      ON public.cod_allowed_pincodes
      FOR DELETE
      USING (
        EXISTS (
          SELECT 1
          FROM public.users
          WHERE users.id = auth.uid()
            AND users.user_type = 'admin'
        )
      );
  END IF;
END $$;

-- 3) Force flagged views to run with caller privileges.
ALTER VIEW IF EXISTS public.order_items_with_details
  SET (security_invoker = true);
ALTER VIEW IF EXISTS public.merchant_bank_details
  SET (security_invoker = true);
ALTER VIEW IF EXISTS public.product_sales_analytics
  SET (security_invoker = true);
