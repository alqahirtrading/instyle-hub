-- Fix Order Number Generation Trigger
-- This script fixes the trigger function issue

-- Step 1: Drop existing trigger if it exists
DROP TRIGGER IF EXISTS trigger_generate_order_number ON orders;

-- Step 2: Drop existing function if it exists
DROP FUNCTION IF EXISTS generate_order_number();

-- Step 3: Create the function properly
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TRIGGER AS $$
DECLARE
    next_number INTEGER;
    current_year TEXT;
    current_month TEXT;
    pattern TEXT;
BEGIN
    -- Get current year and month
    current_year := EXTRACT(YEAR FROM NOW())::TEXT;
    current_month := LPAD(EXTRACT(MONTH FROM NOW())::TEXT, 2, '0');
    pattern := 'ORD-' || current_year || '-' || current_month || '-%';
    
    -- Find the highest number for this month
    SELECT COALESCE(MAX(CAST(SUBSTRING(order_number FROM 12) AS INTEGER)), 0)
    INTO next_number
    FROM orders
    WHERE order_number LIKE pattern;
    
    -- Generate the new order number
    NEW.order_number := 'ORD-' || current_year || '-' || current_month || '-' || 
                       LPAD((next_number + 1)::TEXT, 4, '0');
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 4: Create the trigger
CREATE TRIGGER trigger_generate_order_number
    BEFORE INSERT ON orders
    FOR EACH ROW
    EXECUTE FUNCTION generate_order_number();

-- Step 5: Test the function (this should work now)
SELECT 'Trigger function created successfully' as status;

-- Step 6: Verify the trigger exists
SELECT 
    trigger_name,
    event_object_table,
    event_manipulation,
    action_statement
FROM information_schema.triggers 
WHERE trigger_name = 'trigger_generate_order_number'
AND trigger_schema = 'public';

-- Step 7: Test with a sample order (optional - uncomment to test)
-- INSERT INTO orders (user_id, payment_method, subtotal, delivery_fee, discount, total_amount, payment_status)
-- VALUES (
--     (SELECT id FROM auth.users LIMIT 1),
--     'cash_on_delivery',
--     10.00,
--     5.99,
--     0.00,
--     15.99,
--     'pending'
-- );
-- 
-- SELECT order_number FROM orders ORDER BY created_at DESC LIMIT 1;
-- 
-- -- Clean up test data
-- DELETE FROM orders WHERE order_number LIKE 'ORD-%' AND created_at > NOW() - INTERVAL '1 minute';
