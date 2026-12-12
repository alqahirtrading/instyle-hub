-- Complete Orders Fix Script
-- This script fixes both the order status field and the foreign key relationship

-- ========================================
-- PART 1: Update Order Status Field
-- ========================================

-- Step 1: Check current status values
SELECT DISTINCT status FROM orders ORDER BY status;

-- Step 2: Update the status check constraint
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

-- Step 3: Add the new check constraint with updated status values
ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN ('pending', 'ongoing', 'packing', 'picked', 'in_transit', 'completed', 'cancelled'));

-- Step 4: Update the default value to 'ongoing'
ALTER TABLE orders ALTER COLUMN status SET DEFAULT 'ongoing';

-- Step 5: Update existing orders that have old status values
UPDATE orders SET status = 'ongoing' WHERE status = 'pending';
UPDATE orders SET status = 'packing' WHERE status IN ('confirmed', 'processing');
UPDATE orders SET status = 'in_transit' WHERE status = 'shipped';
UPDATE orders SET status = 'completed' WHERE status = 'delivered';

-- Step 6: Set any remaining orders without a status to 'ongoing'
UPDATE orders SET status = 'ongoing' WHERE status IS NULL OR status = '';

-- ========================================
-- PART 2: Fix Foreign Key Relationship
-- ========================================

-- Step 7: Add the foreign key constraint if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_type = 'FOREIGN KEY' 
        AND table_name = 'orders' 
        AND constraint_name LIKE '%delivery_address_id%'
    ) THEN
        ALTER TABLE orders 
        ADD CONSTRAINT fk_orders_delivery_address 
        FOREIGN KEY (delivery_address_id) 
        REFERENCES user_addresses(id) 
        ON DELETE SET NULL;
        
        RAISE NOTICE 'Foreign key constraint added successfully';
    ELSE
        RAISE NOTICE 'Foreign key constraint already exists';
    END IF;
END $$;

-- ========================================
-- PART 3: Verification
-- ========================================

-- Step 8: Verify the status changes
SELECT 
    column_name,
    column_default,
    is_nullable,
    data_type
FROM information_schema.columns 
WHERE table_name = 'orders' 
AND column_name = 'status'
AND table_schema = 'public';

-- Step 9: Show the new status distribution
SELECT 
    status,
    COUNT(*) as count
FROM orders 
GROUP BY status 
ORDER BY status;

-- Step 10: Verify the foreign key constraint
SELECT 
    tc.constraint_name,
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM 
    information_schema.table_constraints AS tc 
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
      AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND tc.table_name = 'orders'
    AND kcu.column_name = 'delivery_address_id';

-- Step 11: Test the relationship
SELECT 
    o.id as order_id,
    o.order_number,
    o.status,
    o.delivery_address_id,
    ua.id as address_id,
    ua.name as address_name,
    ua.full_address
FROM orders o
LEFT JOIN user_addresses ua ON o.delivery_address_id = ua.id
LIMIT 5;

-- Step 12: Success message
SELECT 'Complete orders fix applied successfully' as status;
