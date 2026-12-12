-- =============================================================================
-- Supabase diagnostics: users table & auth consistency (merchant logout issues)
-- Run this in Supabase Dashboard → SQL Editor. Uses only public schema + auth
-- where allowed (auth.users is readable in SQL Editor).
-- =============================================================================

-- 1) Users table: row counts by user_type (merchant vs customer)
SELECT
  user_type,
  COUNT(*) AS count
FROM public.users
GROUP BY user_type
ORDER BY user_type;

-- 2) Merchant profiles: sample rows to verify structure (app expects id, user_type, etc.)
SELECT
  id,
  email,
  name,
  user_type,
  store_name,
  created_at,
  updated_at
FROM public.users
WHERE user_type = 'merchant'
ORDER BY updated_at DESC
LIMIT 20;

-- 3) Orphaned auth users: in auth.users but NO row in public.users
--    (these would get "no profile" / PGRST116 when app calls .from('users').eq('id', user.id).single())
SELECT
  au.id,
  au.email,
  au.created_at
FROM auth.users au
LEFT JOIN public.users pu ON pu.id = au.id
WHERE pu.id IS NULL
ORDER BY au.created_at DESC
LIMIT 50;

-- 4) RLS policies on public.users (might block SELECT for the current user)
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'users';

-- 5) Rows with NULL or invalid user_type (could break app logic)
SELECT
  id,
  email,
  name,
  user_type,
  created_at
FROM public.users
WHERE user_type IS NULL
   OR user_type NOT IN ('merchant', 'customer');

-- 6) Duplicate ids (should be 0; id should be PK)
SELECT id, COUNT(*)
FROM public.users
GROUP BY id
HAVING COUNT(*) > 1;
