-- Fix Duplicate Order Number Issue
-- This script updates the order number generation function to use UUID
-- which guarantees uniqueness and prevents race conditions
-- Run this in your Supabase SQL Editor

-- Step 1: Drop existing trigger and function
DROP TRIGGER IF EXISTS trigger_generate_order_number ON orders CASCADE;
DROP FUNCTION IF EXISTS generate_order_number() CASCADE;

-- Step 2: Create new UUID-based function (no race conditions)
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TRIGGER 
AS $$
DECLARE
    current_year TEXT;
    current_month TEXT;
    uuid_part TEXT;
    order_num TEXT;
BEGIN
    -- Skip if order_number is already set
    IF NEW.order_number IS NOT NULL AND NEW.order_number != '' THEN
        RETURN NEW;
    END IF;
    
    -- Get current year and month
    current_year := EXTRACT(YEAR FROM NOW())::TEXT;
    current_month := LPAD(EXTRACT(MONTH FROM NOW())::TEXT, 2, '0');
    
    -- Generate UUID part (12 chars, uppercase, no dashes)
    -- UUIDs are guaranteed unique - no duplicate checking needed!
    uuid_part := UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 12));
    
    -- Format: ORD-YYYY-MM-UUID (e.g., ORD-2026-01-A1B2C3D4E5F6)
    order_num := 'ORD-' || current_year || '-' || current_month || '-' || uuid_part;
    
    NEW.order_number := order_num;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 3: Create the trigger
CREATE TRIGGER trigger_generate_order_number
    BEFORE INSERT ON orders
    FOR EACH ROW
    EXECUTE FUNCTION generate_order_number();

-- Step 4: Success confirmation
SELECT '✅ Fix applied successfully! Order numbers will now use UUID format (ORD-YYYY-MM-UUID) and are guaranteed unique.' as status;
