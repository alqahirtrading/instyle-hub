-- Test script for variant quantity management system
-- Run this after setting up the main functions to verify they work correctly

-- Step 1: Create a test product with variants
INSERT INTO products (
    id,
    user_id,
    category_id,
    name,
    description,
    price,
    quantity,
    has_variants,
    variants,
    status
) VALUES (
    gen_random_uuid(),
    (SELECT id FROM users LIMIT 1), -- Replace with actual user ID
    (SELECT id FROM categories WHERE name = 'Fashion' LIMIT 1),
    'Test T-Shirt with Variants',
    'A test product to verify variant quantity management',
    29.99,
    40, -- Total quantity across all variants
    true,
    '[
        {
            "id": "test-variant-1",
            "size": "14",
            "color": "Black",
            "quantity": 20
        },
        {
            "id": "test-variant-2",
            "size": "28",
            "color": "Yellow",
            "quantity": 20
        }
    ]'::jsonb,
    'active'
) ON CONFLICT DO NOTHING;

-- Step 2: Get the test product ID
DO $$
DECLARE
    test_product_id UUID;
    test_variant_id TEXT := 'test-variant-1';
BEGIN
    -- Get the test product ID
    SELECT id INTO test_product_id 
    FROM products 
    WHERE name = 'Test T-Shirt with Variants' 
    LIMIT 1;
    
    IF test_product_id IS NULL THEN
        RAISE NOTICE 'Test product not found. Please check the insert statement.';
        RETURN;
    END IF;
    
    RAISE NOTICE 'Test product ID: %', test_product_id;
    
    -- Step 3: Test the decrement function
    RAISE NOTICE 'Testing decrement function...';
    
    -- Decrement 5 items from the Black 14 variant
    PERFORM decrement_product_and_variant_quantities_for_order(
        test_product_id,
        5,
        test_variant_id,
        '14',
        'Black'
    );
    
    RAISE NOTICE 'Successfully decremented 5 items from variant %', test_variant_id;
    
    -- Step 4: Verify the quantities were updated
    RAISE NOTICE 'Verifying quantities...';
    
    -- Show current product state
    RAISE NOTICE 'Product: %', (
        SELECT jsonb_pretty(
            jsonb_build_object(
                'id', id,
                'name', name,
                'total_quantity', quantity,
                'variants', variants
            )
        )
        FROM products 
        WHERE id = test_product_id
    );
    
    -- Step 5: Test the restore function
    RAISE NOTICE 'Testing restore function...';
    
    -- Restore 3 items to the Black 14 variant
    PERFORM restore_product_and_variant_quantities_for_cancelled_order(
        test_product_id,
        3,
        test_variant_id,
        '14',
        'Black'
    );
    
    RAISE NOTICE 'Successfully restored 3 items to variant %', test_variant_id;
    
    -- Step 6: Verify the quantities were restored
    RAISE NOTICE 'Verifying restored quantities...';
    
    -- Show final product state
    RAISE NOTICE 'Final product state: %', (
        SELECT jsonb_pretty(
            jsonb_build_object(
                'id', id,
                'name', name,
                'total_quantity', quantity,
                'variants', variants
            )
        )
        FROM products 
        WHERE id = test_product_id
    );
    
    RAISE NOTICE 'Test completed successfully!';
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Test failed with error: %', SQLERRM;
END $$;

-- Step 7: Clean up test data (optional)
-- Uncomment the following lines to remove test data after testing
/*
DELETE FROM products WHERE name = 'Test T-Shirt with Variants';
RAISE NOTICE 'Test data cleaned up';
*/

-- Step 8: Show summary of all products with variants
SELECT 
    id,
    name,
    quantity as total_quantity,
    has_variants,
    CASE 
        WHEN has_variants AND variants IS NOT NULL 
        THEN jsonb_array_length(variants) 
        ELSE 0 
    END as variant_count,
    CASE 
        WHEN has_variants AND variants IS NOT NULL 
        THEN variants 
        ELSE '[]'::jsonb 
    END as variants
FROM products 
WHERE has_variants = true 
ORDER BY created_at DESC 
LIMIT 5;
