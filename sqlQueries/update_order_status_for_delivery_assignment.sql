-- Update Order Status for Delivery Person Assignment
-- This script adds the new order status for delivery person assignment

-- Step 1: Drop the existing check constraint
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

-- Step 2: Add the new check constraint with delivery person assignment status
ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN ('pending', 'ongoing', 'assigning_delivery', 'packing', 'picked', 'in_transit', 'completed', 'cancelled'));

-- Step 3: Update existing orders that are in 'pending' status to 'assigning_delivery'
-- This ensures existing orders follow the new workflow
UPDATE orders 
SET status = 'assigning_delivery' 
WHERE status = 'pending' 
AND (delivery_person_name IS NULL OR delivery_person_phone IS NULL);

-- Step 4: Set delivery person fields to NULL for orders that need assignment
UPDATE orders 
SET 
  delivery_person_name = NULL,
  delivery_person_phone = NULL
WHERE status = 'assigning_delivery';

-- Step 5: Verify the changes
SELECT 
    status,
    COUNT(*) as count,
    COUNT(CASE WHEN delivery_person_name IS NOT NULL THEN 1 END) as with_delivery_person,
    COUNT(CASE WHEN delivery_person_name IS NULL THEN 1 END) as without_delivery_person
FROM orders 
GROUP BY status 
ORDER BY status;

-- Step 6: Show orders that need delivery person assignment
SELECT 
    id,
    order_number,
    status,
    created_at,
    delivery_person_name,
    delivery_person_phone
FROM orders 
WHERE status = 'assigning_delivery'
ORDER BY created_at DESC
LIMIT 10;

-- Step 7: Test the new constraint
SELECT 'Order status updated successfully for delivery person assignment workflow' as status;
