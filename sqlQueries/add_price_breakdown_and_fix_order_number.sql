-- Migration: Add Price Breakdown Fields and Fix Duplicate Order Number Issue
-- Date: 2024-12-14
-- Description: 
--   1. Fixes duplicate order number generation by using UUID-based approach
--   2. Adds price breakdown fields to orders table for better tracking

-- ========================================
-- PART 1: Fix Duplicate Order Number Issue
-- ========================================

-- Step 1: Drop existing trigger and function
DROP TRIGGER IF EXISTS trigger_generate_order_number ON orders;
DROP FUNCTION IF EXISTS generate_order_number();

-- Step 2: Create a more robust order number generation function using UUID
-- This ensures uniqueness even with concurrent inserts
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TRIGGER AS $$
DECLARE
    current_year TEXT;
    current_month TEXT;
    uuid_part TEXT;
    order_num TEXT;
    max_attempts INTEGER := 10;
    attempt INTEGER := 0;
BEGIN
    -- Get current year and month
    current_year := EXTRACT(YEAR FROM NOW())::TEXT;
    current_month := LPAD(EXTRACT(MONTH FROM NOW())::TEXT, 2, '0');
    
    -- Generate a unique order number using UUID to ensure uniqueness
    -- Format: ORD-YYYY-MM-UUID (first 8 chars of UUID for readability)
    LOOP
        uuid_part := UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 8));
        order_num := 'ORD-' || current_year || '-' || current_month || '-' || uuid_part;
        
        -- Check if this order number already exists
        IF NOT EXISTS (SELECT 1 FROM orders WHERE order_number = order_num) THEN
            NEW.order_number := order_num;
            RETURN NEW;
        END IF;
        
        attempt := attempt + 1;
        IF attempt >= max_attempts THEN
            -- Fallback: use timestamp if UUID approach fails
            order_num := 'ORD-' || current_year || '-' || current_month || '-' || 
                        EXTRACT(EPOCH FROM NOW())::BIGINT || '-' ||
                        EXTRACT(MICROSECONDS FROM NOW())::BIGINT;
            NEW.order_number := order_num;
            RETURN NEW;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Step 3: Create the trigger
CREATE TRIGGER trigger_generate_order_number
    BEFORE INSERT ON orders
    FOR EACH ROW
    WHEN (NEW.order_number IS NULL OR NEW.order_number = '')
    EXECUTE FUNCTION generate_order_number();

-- ========================================
-- PART 2: Add Price Breakdown Fields
-- ========================================

-- Step 4: Add base_delivery_fee column (regular delivery fee before any special fees)
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS base_delivery_fee DECIMAL(10,2) DEFAULT 0;

-- Step 5: Add urgent_delivery_fee column (special/urgent delivery fee if selected)
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS urgent_delivery_fee DECIMAL(10,2) DEFAULT 0;

-- Step 6: Add promo_discount column (discount amount from promo code on subtotal)
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS promo_discount DECIMAL(10,2) DEFAULT 0;

-- Step 7: Add promo_delivery_discount column (discount on delivery fee from promo code)
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS promo_delivery_discount DECIMAL(10,2) DEFAULT 0;

-- Step 8: Add comments to the new columns
COMMENT ON COLUMN orders.base_delivery_fee IS 'Base delivery fee before any special delivery fees or discounts';
COMMENT ON COLUMN orders.urgent_delivery_fee IS 'Additional fee for urgent/special delivery if selected';
COMMENT ON COLUMN orders.promo_discount IS 'Discount amount applied to subtotal from promo code';
COMMENT ON COLUMN orders.promo_delivery_discount IS 'Discount amount applied to delivery fee from promo code';

-- Step 9: Backfill existing records (set defaults based on current values)
-- Set base_delivery_fee to delivery_fee for existing records
UPDATE orders 
SET base_delivery_fee = delivery_fee 
WHERE base_delivery_fee IS NULL OR base_delivery_fee = 0;

-- Step 10: Add indexes for better query performance (optional but recommended)
CREATE INDEX IF NOT EXISTS idx_orders_base_delivery_fee ON orders(base_delivery_fee);
CREATE INDEX IF NOT EXISTS idx_orders_urgent_delivery_fee ON orders(urgent_delivery_fee);

-- ========================================
-- PART 3: Verification
-- ========================================

-- Step 11: Verify the new columns exist
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'orders' 
AND column_name IN ('base_delivery_fee', 'urgent_delivery_fee', 'promo_discount', 'promo_delivery_discount')
ORDER BY column_name;

-- Step 12: Verify the trigger exists
SELECT 
    trigger_name,
    event_object_table,
    event_manipulation,
    action_statement
FROM information_schema.triggers 
WHERE trigger_name = 'trigger_generate_order_number'
AND trigger_schema = 'public';

-- Step 13: Show summary
SELECT 
    'Migration completed successfully' as status,
    COUNT(*) as total_orders,
    COUNT(CASE WHEN base_delivery_fee IS NOT NULL THEN 1 END) as orders_with_base_delivery_fee,
    COUNT(CASE WHEN urgent_delivery_fee > 0 THEN 1 END) as orders_with_urgent_delivery
FROM orders;
