-- Check Database Status Script
-- This script shows what tables, policies, and functions already exist

-- Check if tables exist
SELECT 
    schemaname,
    tablename,
    rowsecurity,
    CASE 
        WHEN tablename IN ('categories', 'products', 'orders', 'order_items', 'user_addresses') 
        THEN 'Required Table'
        ELSE 'Other Table'
    END as table_type
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('categories', 'products', 'orders', 'order_items', 'user_addresses')
ORDER BY tablename;

-- Check existing policies
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    cmd,
    qual
FROM pg_policies 
WHERE schemaname = 'public'
AND tablename IN ('categories', 'products', 'orders', 'order_items', 'user_addresses')
ORDER BY tablename, policyname;

-- Check existing triggers
SELECT 
    trigger_name,
    event_object_table,
    event_manipulation,
    action_statement
FROM information_schema.triggers 
WHERE trigger_schema = 'public'
AND event_object_table IN ('categories', 'products', 'orders', 'order_items', 'user_addresses')
ORDER BY event_object_table, trigger_name;

-- Check existing functions
SELECT 
    proname,
    prosrc
FROM pg_proc 
WHERE proname IN ('generate_order_number', 'update_updated_at_column', 'ensure_single_default_address')
ORDER BY proname;

-- Check existing indexes
SELECT 
    indexname,
    tablename,
    indexdef
FROM pg_indexes 
WHERE schemaname = 'public'
AND tablename IN ('categories', 'products', 'orders', 'order_items', 'user_addresses')
ORDER BY tablename, indexname;

-- Check if any data exists in tables
SELECT 
    'categories' as table_name,
    COUNT(*) as row_count
FROM categories
UNION ALL
SELECT 
    'products' as table_name,
    COUNT(*) as row_count
FROM products
UNION ALL
SELECT 
    'orders' as table_name,
    COUNT(*) as row_count
FROM orders
UNION ALL
SELECT 
    'order_items' as table_name,
    COUNT(*) as row_count
FROM order_items
UNION ALL
SELECT 
    'user_addresses' as table_name,
    COUNT(*) as row_count
FROM user_addresses;
