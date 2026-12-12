-- Add tracking fields to orders table
-- This script adds tracking functionality to existing orders

-- Step 1: Update status constraint to match new status values
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN ('pending', 'ongoing', 'packing', 'picked', 'in_transit', 'completed', 'cancelled'));

-- Step 2: Add tracking fields to orders table
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number VARCHAR(100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS current_location VARCHAR(255);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS current_latitude DECIMAL(10, 8);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS current_longitude DECIMAL(11, 8);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_person_id UUID;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_person_name VARCHAR(100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_person_phone VARCHAR(20);

-- Step 3: Update existing orders with default tracking data
UPDATE orders 
SET 
    current_location = 'Dubai, U.A.E',
    current_latitude = 25.2048,
    current_longitude = 55.2708,
    delivery_person_name = 'John Doe',
    delivery_person_phone = '+971 50 123 4567'
WHERE current_location IS NULL;

-- Step 4: Generate tracking numbers for existing orders
UPDATE orders 
SET tracking_number = 'TRK-' || SUBSTRING(id::text, 1, 8) || '-' || 
                     EXTRACT(YEAR FROM created_at) || 
                     LPAD(EXTRACT(MONTH FROM created_at)::TEXT, 2, '0')
WHERE tracking_number IS NULL;

-- Step 5: Create indexes for tracking fields
CREATE INDEX IF NOT EXISTS idx_orders_tracking_number ON orders(tracking_number);
CREATE INDEX IF NOT EXISTS idx_orders_current_location ON orders(current_location);
CREATE INDEX IF NOT EXISTS idx_orders_delivery_person ON orders(delivery_person_id);

-- Step 6: Verify the changes
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'orders' 
AND column_name IN ('tracking_number', 'current_location', 'current_latitude', 'current_longitude', 'delivery_person_name', 'delivery_person_phone')
AND table_schema = 'public'
ORDER BY column_name;

-- Step 7: Show sample tracking data
SELECT 
    order_number,
    status,
    tracking_number,
    current_location,
    delivery_person_name,
    delivery_person_phone
FROM orders 
LIMIT 5;

-- Step 8: Success message
SELECT 'Tracking fields added successfully to orders table' as status;
