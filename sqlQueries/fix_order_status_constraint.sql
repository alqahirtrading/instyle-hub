-- Fix Order Status Constraint
-- This script ensures the order status constraint is properly set up

-- Step 1: Check current status values in orders table
SELECT DISTINCT status FROM orders ORDER BY status;

-- Step 2: Drop the existing constraint if it exists
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

-- Step 3: Add the correct constraint with all valid status values
ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN ('pending', 'ongoing', 'packing', 'picked', 'in_transit', 'completed', 'cancelled'));

-- Step 4: Set the default value to 'pending'
ALTER TABLE orders ALTER COLUMN status SET DEFAULT 'pending';

-- Step 5: Update any existing orders without a status to 'pending'
UPDATE orders SET status = 'pending' WHERE status IS NULL OR status = '';

-- Step 6: Verify the constraint
SELECT 
    column_name,
    column_default,
    is_nullable,
    data_type
FROM information_schema.columns 
WHERE table_name = 'orders' 
AND column_name = 'status'
AND table_schema = 'public';

-- Step 7: Show current status distribution
SELECT 
    status,
    COUNT(*) as count
FROM orders 
GROUP BY status 
ORDER BY status;

-- Step 8: Success message
SELECT 'Order status constraint fixed successfully' as status;
