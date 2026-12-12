-- Customer account soft-delete (C-07)
-- Mark the account deleted. Orders, addresses, and other records stay unchanged.
-- 30-day grace reactivation.

-- ---------------------------------------------------------------------------
-- users: deleted status + grace timestamps + archive pointer
-- ---------------------------------------------------------------------------
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deletion_grace_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS prior_archive_id uuid;

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_status_check;
ALTER TABLE public.users
  ADD CONSTRAINT users_status_check
  CHECK (
    (status)::text = ANY (
      (ARRAY[
        'active'::character varying,
        'inactive'::character varying,
        'suspended'::character varying,
        'pending'::character varying,
        'deleted'::character varying
      ])::text[]
    )
  );

-- Phone unique only among non-deleted accounts
DROP INDEX IF EXISTS public.idx_users_phone_unique;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_unique
  ON public.users USING btree (phone)
  WHERE phone IS NOT NULL AND (status IS NULL OR status::text <> 'deleted');

CREATE INDEX IF NOT EXISTS idx_users_deleted_at
  ON public.users (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Archive of PII when user declines restore / past grace (fresh start)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.deleted_user_archives (
  id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  auth_user_id uuid NOT NULL,
  archived_at timestamptz DEFAULT now() NOT NULL,
  original_deleted_at timestamptz,
  name character varying(255),
  email character varying(255),
  phone character varying(20),
  address text,
  city character varying(100),
  country character varying(100),
  date_of_birth date,
  profile_image text,
  pincode character varying(20),
  snapshot jsonb DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_deleted_user_archives_auth_user_id
  ON public.deleted_user_archives (auth_user_id);

ALTER TABLE public.deleted_user_archives ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access deleted_user_archives"
  ON public.deleted_user_archives;
-- No public policies: only service role / SECURITY DEFINER functions

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_prior_archive_id_fkey'
      AND conrelid = 'public.users'::regclass
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_prior_archive_id_fkey
      FOREIGN KEY (prior_archive_id)
      REFERENCES public.deleted_user_archives(id)
      ON DELETE SET NULL;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Soft-delete helper (callable from edge with service role)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.soft_delete_customer_account(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_active_count integer;
  v_grace timestamptz := now() + interval '30 days';
BEGIN
  SELECT COUNT(*)::integer INTO v_active_count
  FROM public.orders
  WHERE user_id = p_user_id
    AND status IN (
      'pending',
      'ongoing',
      'packing',
      'picked',
      'in_transit',
      'assigning_delivery'
    );

  IF v_active_count > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'active_orders',
      'active_count', v_active_count
    );
  END IF;

  UPDATE public.users
  SET
    status = 'deleted',
    deleted_at = now(),
    deletion_grace_ends_at = v_grace,
    updated_at = now()
  WHERE id = p_user_id
    AND COALESCE(user_type, '') = 'customer';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'not_found');
  END IF;

  -- Orders, order items, addresses, invoices, and reviews are left as stored.

  RETURN jsonb_build_object(
    'success', true,
    'deletion_grace_ends_at', v_grace
  );
END;
$$;

REVOKE ALL ON FUNCTION public.soft_delete_customer_account(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.soft_delete_customer_account(uuid) TO service_role;

-- Restore within grace
CREATE OR REPLACE FUNCTION public.restore_customer_account(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.users%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.users WHERE id = p_user_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'not_found');
  END IF;

  IF v_row.status IS DISTINCT FROM 'deleted' THEN
    RETURN jsonb_build_object('success', false, 'error', 'not_deleted');
  END IF;

  IF v_row.deletion_grace_ends_at IS NULL
     OR v_row.deletion_grace_ends_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'grace_expired');
  END IF;

  UPDATE public.users
  SET
    status = 'active',
    deleted_at = NULL,
    deletion_grace_ends_at = NULL,
    updated_at = now()
  WHERE id = p_user_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.restore_customer_account(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.restore_customer_account(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.restore_customer_account(uuid) TO authenticated;

-- Decline restore / post-grace: archive PII and reset live profile
CREATE OR REPLACE FUNCTION public.start_fresh_after_customer_delete(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.users%ROWTYPE;
  v_archive_id uuid;
BEGIN
  SELECT * INTO v_row FROM public.users WHERE id = p_user_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'not_found');
  END IF;

  IF v_row.status IS DISTINCT FROM 'deleted' THEN
    -- Already active: nothing to do
    IF v_row.status = 'active' THEN
      RETURN jsonb_build_object('success', true, 'already_active', true);
    END IF;
    RETURN jsonb_build_object('success', false, 'error', 'not_deleted');
  END IF;

  INSERT INTO public.deleted_user_archives (
    auth_user_id,
    original_deleted_at,
    name,
    email,
    phone,
    address,
    city,
    country,
    date_of_birth,
    profile_image,
    pincode,
    snapshot
  ) VALUES (
    p_user_id,
    v_row.deleted_at,
    v_row.name,
    v_row.email,
    v_row.phone,
    v_row.address,
    v_row.city,
    v_row.country,
    v_row.date_of_birth,
    v_row.profile_image,
    v_row.pincode,
    to_jsonb(v_row)
  )
  RETURNING id INTO v_archive_id;

  UPDATE public.users
  SET
    status = 'active',
    deleted_at = NULL,
    deletion_grace_ends_at = NULL,
    prior_archive_id = v_archive_id,
    name = 'Customer',
    email = NULL,
    address = NULL,
    city = NULL,
    country = NULL,
    date_of_birth = NULL,
    profile_image = NULL,
    pincode = NULL,
    saved_product_ids = '[]'::jsonb,
    updated_at = now()
  WHERE id = p_user_id;

  RETURN jsonb_build_object('success', true, 'archive_id', v_archive_id);
END;
$$;

REVOKE ALL ON FUNCTION public.start_fresh_after_customer_delete(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_fresh_after_customer_delete(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.start_fresh_after_customer_delete(uuid) TO authenticated;
