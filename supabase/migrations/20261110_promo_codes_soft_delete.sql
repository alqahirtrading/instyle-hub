-- Soft-delete support for promo codes.
-- Keep rows so orders.promo_code_id FKs remain valid; hide deleted codes from UI/RPC.

ALTER TABLE public.promo_codes
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'promo_codes_status_check'
      AND conrelid = 'public.promo_codes'::regclass
  ) THEN
    ALTER TABLE public.promo_codes
      ADD CONSTRAINT promo_codes_status_check
      CHECK (status = ANY (ARRAY['active'::text, 'deleted'::text]));
  END IF;
END $$;

UPDATE public.promo_codes
SET status = 'active'
WHERE status IS NULL OR status = '';

CREATE INDEX IF NOT EXISTS idx_promo_codes_status
  ON public.promo_codes (status);

-- Reject deleted codes even if active is still true.
CREATE OR REPLACE FUNCTION public.apply_promo_code_atomic(p_code text)
RETURNS TABLE(success boolean, message text, new_usage_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
BEGIN
  RETURN QUERY
  WITH updated AS (
    UPDATE public.promo_codes
    SET usage_count = usage_count + 1,
        updated_at = v_now
    WHERE upper(code) = upper(trim(p_code))
      AND active = true
      AND status <> 'deleted'
      AND start_date <= v_now
      AND end_date >= v_now
      AND (usage_limit IS NULL OR usage_count < usage_limit)
    RETURNING usage_count
  )
  SELECT
    true AS success,
    'applied'::text AS message,
    usage_count AS new_usage_count
  FROM updated;

  IF NOT FOUND THEN
    RETURN QUERY
    SELECT
      false AS success,
      'expired/inactive/usage_limit_reached'::text AS message,
      NULL::integer AS new_usage_count;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_promo_code_atomic(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_promo_code_atomic(text) TO authenticated;
