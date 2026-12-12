-- Test Product Quantity Updates
-- This script tests the quantity update functionality

-- Step 1: Show current product quantities
SELECT 
    id,
    name,
    quantity,
    price,
    updated_at
FROM products 
ORDER BY updated_at DESC 
LIMIT 10;

-- Step 2: Test the decrement function with a sample product
-- Replace 'YOUR_PRODUCT_ID' with an actual product ID from the above query
DO $$
DECLARE
    test_product_id UUID;
    original_quantity INTEGER;
    new_quantity INTEGER;
BEGIN
    -- Get a product to test with
    SELECT id, quantity INTO test_product_id, original_quantity
    FROM products 
    WHERE quantity > 0 
    LIMIT 1;
    
    IF test_product_id IS NULL THEN
        RAISE NOTICE 'No products with quantity > 0 found for testing';
        RETURN;
    END IF;
    
    RAISE NOTICE 'Testing with product ID: %, Original quantity: %', test_product_id, original_quantity;
    
    -- Test decrementing by 1
    PERFORM decrement_product_quantity_for_order(test_product_id, 1);
    
    -- Check the new quantity
    SELECT quantity INTO new_quantity
    FROM products
    WHERE id = test_product_id;
    
    RAISE NOTICE 'New quantity after decrement: %', new_quantity;
    
    -- Verify the change
    IF new_quantity = original_quantity - 1 THEN
        RAISE NOTICE 'SUCCESS: Quantity updated correctly';
    ELSE
        RAISE NOTICE 'ERROR: Quantity not updated correctly. Expected: %, Got: %', original_quantity - 1, new_quantity;
    END IF;
    
    -- Restore the original quantity for testing
    UPDATE products 
    SET quantity = original_quantity, updated_at = NOW()
    WHERE id = test_product_id;
    
    RAISE NOTICE 'Restored original quantity: %', original_quantity;
    
END $$;

-- Step 3: Test insufficient stock scenario
DO $$
DECLARE
    test_product_id UUID;
    current_quantity INTEGER;
BEGIN
    -- Get a product with low quantity
    SELECT id, quantity INTO test_product_id, current_quantity
    FROM products 
    WHERE quantity > 0 AND quantity < 10
    LIMIT 1;
    
    IF test_product_id IS NULL THEN
        RAISE NOTICE 'No products with low quantity found for testing insufficient stock scenario';
        RETURN;
    END IF;
    
    RAISE NOTICE 'Testing insufficient stock with product ID: %, Current quantity: %', test_product_id, current_quantity;
    
    -- Try to decrement more than available (this should fail)
    BEGIN
        PERFORM decrement_product_quantity_for_order(test_product_id, current_quantity + 1);
        RAISE NOTICE 'ERROR: Should have failed due to insufficient stock';
    EXCEPTION
        WHEN OTHERS THEN
            RAISE NOTICE 'SUCCESS: Correctly prevented insufficient stock purchase. Error: %', SQLERRM;
    END;
    
END $$;

-- Step 4: Show final product quantities
SELECT 
    id,
    name,
    quantity,
    updated_at
FROM products 
ORDER BY updated_at DESC 
LIMIT 10;

-- Step 5: Check if any products have negative quantities (should not happen)
SELECT 
    id,
    name,
    quantity
FROM products 
WHERE quantity < 0;

-- Step 6: Show recent order items to verify order creation
SELECT 
    oi.id,
    oi.order_id,
    oi.product_id,
    oi.product_name,
    oi.quantity,
    oi.total_price,
    oi.created_at
FROM order_items oi
ORDER BY oi.created_at DESC
LIMIT 10;
