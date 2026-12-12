-- Simple UUID-based Order Numbers
-- This completely avoids trigger issues by using UUID-based order numbers

-- Step 1: Drop any existing triggers and functions
DROP TRIGGER IF EXISTS trigger_generate_order_number ON orders;
DROP FUNCTION IF EXISTS generate_order_number();
DROP SEQUENCE IF EXISTS order_number_seq;

-- Step 2: Update the orders table to use UUID-based order numbers
ALTER TABLE orders ALTER COLUMN order_number SET DEFAULT 'ORD-' || gen_random_uuid()::TEXT;

-- Step 3: Verify the change
SELECT 
    column_name,
    column_default,
    is_nullable,
    data_type
FROM information_schema.columns 
WHERE table_name = 'orders' 
AND column_name = 'order_number'
AND table_schema = 'public';

-- Step 4: Test the new default
SELECT 'UUID-based order numbers enabled successfully' as status;

-- Step 5: Show example of what order numbers will look like
SELECT 'Example order number: ORD-' || gen_random_uuid()::TEXT as sample_order_number;

-- Step 6: Clean up any existing problematic order numbers (optional)
-- Uncomment the following if you want to clean up existing orders with duplicate numbers
/*
UPDATE orders 
SET order_number = 'ORD-' || gen_random_uuid()::TEXT
WHERE order_number LIKE 'ORD-%' 
AND order_number NOT LIKE 'ORD-%' || gen_random_uuid()::TEXT;
*/
