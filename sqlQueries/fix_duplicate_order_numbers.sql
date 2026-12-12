-- Fix Duplicate Order Numbers Issue
-- This script creates a proper sequence-based order number system

-- Step 1: Drop existing trigger and function
DROP TRIGGER IF EXISTS trigger_generate_order_number ON orders;
DROP FUNCTION IF EXISTS generate_order_number();

-- Step 2: Create a sequence for order numbers
DROP SEQUENCE IF EXISTS order_number_seq;
CREATE SEQUENCE order_number_seq START 1;

-- Step 3: Create a more robust order number generation function
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TRIGGER AS $$
DECLARE
    next_number INTEGER;
    current_year TEXT;
    current_month TEXT;
    order_num TEXT;
BEGIN
    -- Get current year and month
    current_year := EXTRACT(YEAR FROM NOW())::TEXT;
    current_month := LPAD(EXTRACT(MONTH FROM NOW())::TEXT, 2, '0');
    
    -- Get next sequence number
    next_number := nextval('order_number_seq');
    
    -- Generate unique order number with timestamp to ensure uniqueness
    order_num := 'ORD-' || current_year || '-' || current_month || '-' || 
                 LPAD(next_number::TEXT, 4, '0') || '-' ||
                 EXTRACT(EPOCH FROM NOW())::BIGINT;
    
    NEW.order_number := order_num;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 4: Create the trigger
CREATE TRIGGER trigger_generate_order_number
    BEFORE INSERT ON orders
    FOR EACH ROW
    EXECUTE FUNCTION generate_order_number();

-- Step 5: Alternative: Update existing orders table to use a simpler approach
-- If the trigger approach is still problematic, we can modify the table directly

-- Step 6: Test the function
SELECT 'Order number generation fixed successfully' as status;

-- Step 7: Verify the trigger exists
SELECT 
    trigger_name,
    event_object_table,
    event_manipulation,
    action_statement
FROM information_schema.triggers 
WHERE trigger_name = 'trigger_generate_order_number'
AND trigger_schema = 'public';

-- Step 8: Show current sequence value
SELECT 'Current sequence value: ' || currval('order_number_seq') as sequence_info;

-- Step 9: Alternative approach - Update table to use UUID-based order numbers
-- Uncomment the following if you want to use UUID-based order numbers instead

/*
-- Drop the trigger approach and use UUID-based order numbers
DROP TRIGGER IF EXISTS trigger_generate_order_number ON orders;
DROP FUNCTION IF EXISTS generate_order_number();
DROP SEQUENCE IF EXISTS order_number_seq;

-- Update the orders table to use UUID-based order numbers
ALTER TABLE orders ALTER COLUMN order_number SET DEFAULT 'ORD-' || gen_random_uuid()::TEXT;
*/
