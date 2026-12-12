-- Debug Order Creation Script
-- This script helps identify issues with order creation

-- 1. Check if all required tables exist
SELECT 
    table_name,
    CASE 
        WHEN table_name IN ('orders', 'order_items', 'products', 'user_addresses', 'categories') 
        THEN 'Required Table'
        ELSE 'Other Table'
    END as table_type
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('orders', 'order_items', 'products', 'user_addresses', 'categories')
ORDER BY table_name;

-- 2. Check table structure for orders table
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'orders' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- 3. Check table structure for order_items table
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'order_items' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- 4. Check foreign key constraints
SELECT 
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
AND tc.table_name IN ('orders', 'order_items')
ORDER BY tc.table_name, kcu.column_name;

-- 5. Check if triggers exist
SELECT 
    trigger_name,
    event_object_table,
    event_manipulation,
    action_statement
FROM information_schema.triggers 
WHERE trigger_schema = 'public'
AND event_object_table IN ('orders', 'order_items')
ORDER BY event_object_table, trigger_name;

-- 6. Check RLS policies
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    cmd,
    qual
FROM pg_policies 
WHERE schemaname = 'public'
AND tablename IN ('orders', 'order_items', 'products', 'user_addresses')
ORDER BY tablename, policyname;

-- 7. Check if there are any existing orders (for testing)
SELECT 
    'orders' as table_name,
    COUNT(*) as row_count
FROM orders
UNION ALL
SELECT 
    'order_items' as table_name,
    COUNT(*) as row_count
FROM order_items;

-- 8. Check if the specific product exists
SELECT 
    id,
    name,
    quantity,
    price,
    status
FROM products 
WHERE id = '5e73e86a-73af-474c-9756-140595b51c88';

-- 9. Check if the specific address exists
SELECT 
    id,
    name,
    address_line1,
    city,
    country
FROM user_addresses 
WHERE id = '0c945af7-7738-4090-b13b-887a872f61db';

-- 10. Test order number generation function
SELECT generate_order_number();

-- 11. Check if functions exist
SELECT 
    proname,
    prosrc
FROM pg_proc 
WHERE proname IN ('generate_order_number', 'update_updated_at_column')
ORDER BY proname;
