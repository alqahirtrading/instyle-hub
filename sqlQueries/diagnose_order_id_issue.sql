-- Diagnostic query to check why order IDs are showing as "XX-001"
-- Run this to verify merchant data is properly saved

-- 1. Check if users have store_name and trade_license populated
SELECT 
    id,
    name,
    email,
    user_type,
    store_name,
    trade_license,
    CASE 
        WHEN store_name IS NULL OR TRIM(store_name) = '' THEN 'MISSING'
        ELSE 'OK'
    END as store_name_status,
    CASE 
        WHEN trade_license IS NULL OR TRIM(trade_license) = '' THEN 'MISSING'
        ELSE 'OK'
    END as trade_license_status
FROM public.users
WHERE user_type = 'merchant'
ORDER BY created_at DESC;

-- 2. Check recent orders and their product_owner_id
SELECT 
    o.id as order_id,
    o.order_id as generated_order_id,
    o.product_owner_id,
    o.created_at,
    u.name as merchant_name,
    u.store_name,
    u.trade_license,
    CASE 
        WHEN u.id IS NULL THEN 'USER NOT FOUND IN public.users'
        WHEN u.store_name IS NULL OR TRIM(u.store_name) = '' THEN 'MISSING'
        ELSE 'OK'
    END as store_name_status,
    CASE 
        WHEN u.id IS NULL THEN 'USER NOT FOUND'
        WHEN u.trade_license IS NULL OR TRIM(u.trade_license) = '' THEN 'MISSING'
        ELSE 'OK'
    END as trade_license_status,
    -- Check if user exists in auth.users
    CASE 
        WHEN EXISTS (SELECT 1 FROM auth.users WHERE id = o.product_owner_id) THEN 'EXISTS IN auth.users'
        ELSE 'NOT IN auth.users'
    END as auth_user_status
FROM orders o
LEFT JOIN public.users u ON u.id = o.product_owner_id
ORDER BY o.created_at DESC
LIMIT 10;

-- 2b. Check if product_owner_id exists in auth.users but not in public.users
SELECT 
    o.id as order_id,
    o.order_id as generated_order_id,
    o.product_owner_id,
    CASE 
        WHEN EXISTS (SELECT 1 FROM auth.users WHERE id = o.product_owner_id) THEN 'YES'
        ELSE 'NO'
    END as exists_in_auth_users,
    CASE 
        WHEN EXISTS (SELECT 1 FROM public.users WHERE id = o.product_owner_id) THEN 'YES'
        ELSE 'NO'
    END as exists_in_public_users,
    au.email as auth_email,
    au.raw_user_meta_data->>'name' as auth_name
FROM orders o
LEFT JOIN auth.users au ON au.id = o.product_owner_id
WHERE NOT EXISTS (SELECT 1 FROM public.users WHERE id = o.product_owner_id)
ORDER BY o.created_at DESC
LIMIT 10;

-- 3. Test the helper functions with sample data
SELECT 
    'Test get_store_name_prefix' as test_name,
    get_store_name_prefix('Ahmad Traders', 'Ahmad Ali') as result,
    'Expected: AH' as expected;

SELECT 
    'Test get_trade_license_suffix' as test_name,
    get_trade_license_suffix('TRADE123456') as result,
    'Expected: 456' as expected;

SELECT 
    'Test get_trade_license_suffix (short)' as test_name,
    get_trade_license_suffix('ABC123') as result,
    'Expected: 123' as expected;

-- 4. Check if trigger exists
SELECT 
    trigger_name,
    event_manipulation,
    event_object_table,
    action_statement
FROM information_schema.triggers
WHERE trigger_name = 'trigger_generate_order_id';

-- 5. Check if functions exist
SELECT 
    routine_name,
    routine_type
FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_name IN ('generate_order_id', 'get_store_name_prefix', 'get_trade_license_suffix');

-- 6. Test user lookup directly (replace 'YOUR_PRODUCT_OWNER_ID' with actual UUID from recent order)
-- Run this with the product_owner_id from a recent order that shows "XX-002"
/*
SELECT 
    'Testing user lookup' as test,
    pu.id as public_users_id,
    pu.name as public_users_name,
    pu.store_name,
    pu.trade_license,
    au.id as auth_users_id,
    au.email as auth_email,
    (au.raw_user_meta_data->>'name')::TEXT as auth_name
FROM orders o
LEFT JOIN public.users pu ON pu.id = o.product_owner_id
LEFT JOIN auth.users au ON au.id = o.product_owner_id
WHERE o.order_id = 'XX-002'  -- Replace with your problematic order_id
LIMIT 1;
*/

-- 7. Quick test: Get the most recent order's product_owner_id and check if user exists
SELECT 
    o.order_id,
    o.product_owner_id,
    CASE 
        WHEN EXISTS (SELECT 1 FROM public.users WHERE id = o.product_owner_id) THEN 'FOUND IN public.users'
        ELSE 'NOT FOUND IN public.users'
    END as public_users_check,
    CASE 
        WHEN EXISTS (SELECT 1 FROM auth.users WHERE id = o.product_owner_id) THEN 'FOUND IN auth.users'
        ELSE 'NOT FOUND IN auth.users'
    END as auth_users_check
FROM orders o
WHERE o.order_id LIKE 'XX-%'
ORDER BY o.created_at DESC
LIMIT 5;

