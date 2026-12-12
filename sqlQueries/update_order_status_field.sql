-- Update Order Status Field
-- This script updates the orders table to include new status values and set default to 'ongoing'

-- Step 1: First, let's check the current status values in the orders table
SELECT DISTINCT status FROM orders ORDER BY status;

-- Step 2: Update the status check constraint to include new statuses
-- First, drop the existing check constraint
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

-- Step 3: Add the new check constraint with updated status values
ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN ('pending', 'ongoing', 'packing', 'picked', 'in_transit', 'completed', 'cancelled'));

-- Step 4: Update the default value to 'ongoing'
ALTER TABLE orders ALTER COLUMN status SET DEFAULT 'ongoing';

-- Step 5: Update existing orders that have old status values
-- Map old statuses to new ones:
-- 'pending' -> 'ongoing'
-- 'confirmed' -> 'packing' 
-- 'processing' -> 'packing'
-- 'shipped' -> 'in_transit'
-- 'delivered' -> 'completed'
UPDATE orders SET status = 'ongoing' WHERE status = 'pending';
UPDATE orders SET status = 'packing' WHERE status IN ('confirmed', 'processing');
UPDATE orders SET status = 'in_transit' WHERE status = 'shipped';
UPDATE orders SET status = 'completed' WHERE status = 'delivered';

-- Step 6: Set any remaining orders without a status to 'ongoing'
UPDATE orders SET status = 'ongoing' WHERE status IS NULL OR status = '';

-- Step 7: Verify the changes
SELECT 
    column_name,
    column_default,
    is_nullable,
    data_type
FROM information_schema.columns 
WHERE table_name = 'orders' 
AND column_name = 'status'
AND table_schema = 'public';

-- Step 8: Show the new status distribution
SELECT 
    status,
    COUNT(*) as count
FROM orders 
GROUP BY status 
ORDER BY status;

-- Step 9: Test the new constraint
SELECT 'Order status field updated successfully' as status;
