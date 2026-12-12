-- Fix Product Quantity Updates
-- This script ensures that product quantities can be updated during order creation

-- Step 1: Check current RLS policies on products table
SELECT 
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'products' 
AND schemaname = 'public';

-- Step 2: Add a policy to allow quantity updates during order processing
-- This policy allows authenticated users to update product quantities
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'Allow quantity updates for orders') THEN
        CREATE POLICY "Allow quantity updates for orders" ON products
            FOR UPDATE USING (auth.role() = 'authenticated')
            WITH CHECK (auth.role() = 'authenticated');
    END IF;
END $$;

-- Step 3: Alternative approach - Create a function to update quantities
-- This function can be called by any authenticated user to update product quantities
CREATE OR REPLACE FUNCTION update_product_quantity(
    product_id_param UUID,
    new_quantity_param INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
    current_quantity INTEGER;
BEGIN
    -- Get current quantity
    SELECT quantity INTO current_quantity
    FROM products
    WHERE id = product_id_param;
    
    -- Check if product exists
    IF current_quantity IS NULL THEN
        RAISE EXCEPTION 'Product not found: %', product_id_param;
    END IF;
    
    -- Check if new quantity is valid
    IF new_quantity_param < 0 THEN
        RAISE EXCEPTION 'Quantity cannot be negative';
    END IF;
    
    -- Update the quantity
    UPDATE products 
    SET 
        quantity = new_quantity_param,
        updated_at = NOW()
    WHERE id = product_id_param;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 4: Grant execute permission on the function
GRANT EXECUTE ON FUNCTION update_product_quantity(UUID, INTEGER) TO authenticated;

-- Step 5: Create a function to decrement product quantity
CREATE OR REPLACE FUNCTION decrement_product_quantity_for_order(
    product_id_param UUID,
    quantity_to_subtract INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
    current_quantity INTEGER;
    new_quantity INTEGER;
BEGIN
    -- Get current quantity with row lock
    SELECT quantity INTO current_quantity
    FROM products
    WHERE id = product_id_param
    FOR UPDATE;
    
    -- Check if product exists
    IF current_quantity IS NULL THEN
        RAISE EXCEPTION 'Product not found: %', product_id_param;
    END IF;
    
    -- Check if we have enough stock
    IF current_quantity < quantity_to_subtract THEN
        RAISE EXCEPTION 'Insufficient stock. Available: %, Requested: %', current_quantity, quantity_to_subtract;
    END IF;
    
    -- Calculate new quantity
    new_quantity := current_quantity - quantity_to_subtract;
    
    -- Update the quantity
    UPDATE products 
    SET 
        quantity = new_quantity,
        updated_at = NOW()
    WHERE id = product_id_param;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 6: Grant execute permission on the decrement function
GRANT EXECUTE ON FUNCTION decrement_product_quantity_for_order(UUID, INTEGER) TO authenticated;

-- Step 7: Test the functions
SELECT 'Product quantity update functions created successfully' as status;

-- Step 8: Show current product quantities (for testing)
SELECT 
    id,
    name,
    quantity,
    updated_at
FROM products 
ORDER BY updated_at DESC 
LIMIT 5;

-- Step 9: Verify RLS policies are in place
SELECT 
    policyname,
    cmd,
    permissive
FROM pg_policies 
WHERE tablename = 'products' 
AND schemaname = 'public'
ORDER BY policyname;
