-- Add unique constraint on phone column to prevent duplicate accounts.
-- First resolve existing duplicates by keeping the oldest account per phone and nulling the rest.

-- 1. Resolve duplicates: set phone to NULL for duplicate accounts (keep oldest per phone)
UPDATE public.users
SET phone = NULL, updated_at = NOW()
WHERE phone IS NOT NULL
AND id NOT IN (
  SELECT DISTINCT ON (phone) id
  FROM public.users
  WHERE phone IS NOT NULL
  ORDER BY phone, created_at
);

-- 2. Create partial unique index on phone (allows multiple NULLs)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_unique
ON public.users(phone)
WHERE phone IS NOT NULL;
