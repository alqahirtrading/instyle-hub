-- Test script for product owner ID functionality
-- Run this after setting up the product_owner_id field to verify it works correctly

-- Step 1: Check if the product_owner_id column exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'orders' 
        AND column_name = 'product_owner_id'
    ) THEN
        RAISE NOTICE 'product_owner_id column exists ✓';
    ELSE
        RAISE NOTICE 'product_owner_id column does not exist ✗';
        RETURN;
    END IF;
END $$;

-- Step 2: Check if the index exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE tablename = 'orders' 
        AND indexname = 'idx_orders_product_owner_id'
    ) THEN
        RAISE NOTICE 'product_owner_id index exists ✓';
    ELSE
        RAISE NOTICE 'product_owner_id index does not exist ✗';
    END IF;
END $$;

-- Step 3: Check if the RLS policy exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'orders' 
        AND policyname = 'Product owners can view orders for their products'
    ) THEN
        RAISE NOTICE 'Product owners policy exists ✓';
    ELSE
        RAISE NOTICE 'Product owners policy does not exist ✗';
    END IF;
END $$;

-- Step 4: Show current orders with product owner information
SELECT 
    'Current Orders Status' as info,
    COUNT(*) as total_orders,
    COUNT(CASE WHEN product_owner_id IS NOT NULL THEN 1 END) as orders_with_owner,
    COUNT(CASE WHEN product_owner_id IS NULL THEN 1 END) as orders_without_owner
FROM orders;

-- Step 5: Show sample orders with product owner details
SELECT 
    o.id,
    o.order_number,
    o.status,
    o.user_id as customer_id,
    o.product_owner_id as merchant_id,
    o.created_at,
    -- Get customer email (if available)
    (SELECT email FROM auth.users WHERE id = o.user_id) as customer_email,
    -- Get merchant email (if available)
    (SELECT email FROM auth.users WHERE id = o.product_owner_id) as merchant_email
FROM orders o
WHERE o.product_owner_id IS NOT NULL
ORDER BY o.created_at DESC
LIMIT 5;

-- Step 6: Show orders grouped by product owner
SELECT 
    o.product_owner_id as merchant_id,
    (SELECT email FROM auth.users WHERE id = o.product_owner_id) as merchant_email,
    COUNT(*) as order_count,
    SUM(o.total_amount) as total_revenue,
    MIN(o.created_at) as first_order,
    MAX(o.created_at) as last_order
FROM orders o
WHERE o.product_owner_id IS NOT NULL
GROUP BY o.product_owner_id
ORDER BY order_count DESC;

-- Step 7: Show order items with product details
SELECT 
    oi.order_id,
    o.order_number,
    o.product_owner_id as merchant_id,
    p.name as product_name,
    p.user_id as product_owner,
    oi.quantity,
    oi.total_price,
    oi.selected_size,
    oi.selected_color
FROM order_items oi
JOIN orders o ON oi.order_id = o.id
JOIN products p ON oi.product_id = p.id
WHERE o.product_owner_id IS NOT NULL
ORDER BY o.created_at DESC
LIMIT 10;

-- Step 8: Test RLS policies (run as different users to verify)
-- This section shows what the policies should allow:

-- As a customer (user_id), you should see:
-- SELECT * FROM orders WHERE user_id = auth.uid();

-- As a merchant (product_owner_id), you should see:
-- SELECT * FROM orders WHERE product_owner_id = auth.uid();

-- Step 9: Show any potential data inconsistencies
SELECT 
    'Data Consistency Check' as check_type,
    COUNT(*) as inconsistent_orders
FROM orders o
JOIN order_items oi ON o.id = oi.order_id
JOIN products p ON oi.product_id = p.id
WHERE o.product_owner_id != p.user_id;

-- Step 10: Summary
SELECT 
    'Product Owner ID Implementation Status' as summary,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'orders' 
            AND column_name = 'product_owner_id'
        ) THEN 'Column Added ✓'
        ELSE 'Column Missing ✗'
    END as column_status,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM pg_indexes 
            WHERE tablename = 'orders' 
            AND indexname = 'idx_orders_product_owner_id'
        ) THEN 'Index Created ✓'
        ELSE 'Index Missing ✗'
    END as index_status,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM pg_policies 
            WHERE tablename = 'orders' 
            AND policyname = 'Product owners can view orders for their products'
        ) THEN 'Policy Active ✓'
        ELSE 'Policy Missing ✗'
    END as policy_status;
