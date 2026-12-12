-- Migration: Add merchant_ids array column to orders table
-- This allows orders to track multiple merchants when an order contains items from different merchants

-- Step 1: Add merchant_ids column as nullable initially (to handle existing data)
ALTER TABLE orders
ADD COLUMN IF NOT EXISTS merchant_ids UUID[] DEFAULT ARRAY[]::UUID[];

-- Step 2: Populate existing orders with merchant_ids from product_owner_id
-- For existing orders, set merchant_ids to contain the product_owner_id
UPDATE orders
SET merchant_ids = ARRAY[product_owner_id]
WHERE merchant_ids IS NULL OR array_length(merchant_ids, 1) IS NULL;

-- Step 3: Create GIN index for efficient array containment queries
CREATE INDEX IF NOT EXISTS idx_orders_merchant_ids ON orders USING GIN(merchant_ids);

-- Step 4: Update RLS policy to check merchant_ids array
-- Drop existing policy
DROP POLICY IF EXISTS "Product owners can view orders for their products" ON orders;

-- Create updated policy that checks both merchant_ids array and product_owner_id (for backward compatibility)
CREATE POLICY "Product owners can view orders for their products" ON orders
    FOR SELECT USING (
        auth.uid() = ANY(merchant_ids) OR 
        auth.uid() = product_owner_id -- Backward compatibility for orders without merchant_ids
    );

-- Step 5: Update order_status_history RLS policy
DROP POLICY IF EXISTS "Product owners can view order status history" ON order_status_history;

CREATE POLICY "Product owners can view order status history" ON order_status_history
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM orders 
            WHERE orders.id = order_status_history.order_id 
            AND (
                auth.uid() = ANY(orders.merchant_ids) OR 
                orders.product_owner_id = auth.uid() -- Backward compatibility
            )
        )
    );

-- Add comment for documentation
COMMENT ON COLUMN orders.merchant_ids IS 'Array of merchant IDs (all merchants with items in this order). Used for multi-merchant orders.';
