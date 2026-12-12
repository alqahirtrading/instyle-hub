-- Migration script to add product_owner_id to existing orders table
-- Run this script if you have an existing orders table without the product_owner_id column

-- Step 1: Add the product_owner_id column
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS product_owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Step 2: Add index for the new column
CREATE INDEX IF NOT EXISTS idx_orders_product_owner_id ON orders(product_owner_id);

-- Step 3: Add policy for product owners to view orders for their products
DO $$
BEGIN
    -- Check if the policy already exists
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'orders' 
        AND policyname = 'Product owners can view orders for their products'
    ) THEN
        -- Create the policy
        EXECUTE 'CREATE POLICY "Product owners can view orders for their products" ON orders
            FOR SELECT USING (auth.uid() = product_owner_id)';
        
        RAISE NOTICE 'Policy "Product owners can view orders for their products" created successfully';
    ELSE
        RAISE NOTICE 'Policy "Product owners can view orders for their products" already exists';
    END IF;
END $$;

-- Step 4: Update existing orders to set product_owner_id based on the first product in the order
-- This is a one-time update for existing data
UPDATE orders 
SET product_owner_id = (
    SELECT p.user_id 
    FROM order_items oi 
    JOIN products p ON oi.product_id = p.id 
    WHERE oi.order_id = orders.id 
    LIMIT 1
)
WHERE product_owner_id IS NULL 
AND EXISTS (
    SELECT 1 FROM order_items oi 
    JOIN products p ON oi.product_id = p.id 
    WHERE oi.order_id = orders.id
);

-- Step 5: Show migration results
SELECT 
    'Migration completed' as status,
    COUNT(*) as total_orders,
    COUNT(CASE WHEN product_owner_id IS NOT NULL THEN 1 END) as orders_with_owner,
    COUNT(CASE WHEN product_owner_id IS NULL THEN 1 END) as orders_without_owner
FROM orders;

-- Step 6: Show sample of updated orders
SELECT 
    id,
    order_number,
    user_id,
    product_owner_id,
    status,
    created_at
FROM orders 
WHERE product_owner_id IS NOT NULL 
ORDER BY created_at DESC 
LIMIT 5;

-- Step 7: Verify the new column structure
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'orders' 
AND column_name = 'product_owner_id';
