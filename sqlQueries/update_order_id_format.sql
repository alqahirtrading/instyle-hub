-- Migration: Update order_id generation format
-- New format: First 2 chars of store_name (or merchant name if shorter) + last 3 digits of trade_license + sequential number
-- Example: "AT341-001" where AT = first 2 chars of "Ahmad Traders", 341 = last 3 digits of license, 001 = sequential number

-- Step 1: Create helper function to get store name prefix (first 2 uppercase characters)
CREATE OR REPLACE FUNCTION get_store_name_prefix(store_name TEXT, merchant_name TEXT)
RETURNS TEXT AS $$
DECLARE
    prefix TEXT := '';
    clean_store_name TEXT;
    clean_merchant_name TEXT;
BEGIN
    -- Clean and normalize store_name
    IF store_name IS NOT NULL AND TRIM(store_name) != '' THEN
        clean_store_name := UPPER(REGEXP_REPLACE(TRIM(store_name), '[^A-Za-z]', '', 'g'));
        
        -- If store_name has 2 or more characters, use first 2
        IF LENGTH(clean_store_name) >= 2 THEN
            RETURN SUBSTRING(clean_store_name FROM 1 FOR 2);
        END IF;
        -- If store_name has less than 2 characters, use first 2 characters from merchant name
    END IF;
    
    -- If store_name is null/empty or has less than 2 characters, use first 2 characters from merchant name
    IF merchant_name IS NOT NULL AND TRIM(merchant_name) != '' THEN
        clean_merchant_name := UPPER(REGEXP_REPLACE(TRIM(merchant_name), '[^A-Za-z]', '', 'g'));
        IF LENGTH(clean_merchant_name) >= 2 THEN
            RETURN SUBSTRING(clean_merchant_name FROM 1 FOR 2);
        ELSIF LENGTH(clean_merchant_name) = 1 THEN
            RETURN clean_merchant_name || 'X';
        END IF;
    END IF;
    
    -- Fallback default
    RETURN 'XX';
END;
$$ LANGUAGE plpgsql;

-- Step 2: Create helper function to extract last 3 digits from trade license
CREATE OR REPLACE FUNCTION get_trade_license_suffix(trade_license TEXT)
RETURNS TEXT AS $$
DECLARE
    digits_only TEXT;
    last_three TEXT;
BEGIN
    -- If trade_license is null or empty, return empty string
    IF trade_license IS NULL OR TRIM(trade_license) = '' THEN
        RETURN '';
    END IF;
    
    -- Extract only digits from trade_license
    digits_only := REGEXP_REPLACE(trade_license, '[^0-9]', '', 'g');
    
    -- If no digits found, return empty string
    IF digits_only IS NULL OR LENGTH(digits_only) = 0 THEN
        RETURN '';
    END IF;
    
    -- Get last 3 digits
    IF LENGTH(digits_only) >= 3 THEN
        last_three := SUBSTRING(digits_only FROM GREATEST(1, LENGTH(digits_only) - 2));
    ELSE
        -- If less than 3 digits, use all digits (shouldn't happen per requirements, but handle it)
        last_three := digits_only;
    END IF;
    
    RETURN last_three;
END;
$$ LANGUAGE plpgsql;

-- Step 3: Update the main generate_order_id() function
CREATE OR REPLACE FUNCTION generate_order_id()
RETURNS TRIGGER AS $$
DECLARE
    merchant_store_name TEXT;
    merchant_name TEXT;
    merchant_trade_license TEXT;
    prefix TEXT;
    license_suffix TEXT;
    order_prefix TEXT; -- Combined prefix + license suffix (e.g., "AT341")
    next_number INTEGER;
    order_id_value TEXT;
    user_found BOOLEAN := FALSE;
BEGIN
    -- Skip if order_id is already set
    IF NEW.order_id IS NOT NULL THEN
        RETURN NEW;
    END IF;
    
    -- Get merchant store_name, name, and trade_license from public.users table
    -- First try to get from public.users (where profile data is stored)
    SELECT u.store_name, u.name, u.trade_license 
    INTO merchant_store_name, merchant_name, merchant_trade_license
    FROM public.users u
    WHERE u.id = NEW.product_owner_id;
    
    -- Check if user was found in public.users
    user_found := FOUND;
    
    -- If not found in public.users, try to get at least the name from auth.users
    IF NOT user_found THEN
        RAISE WARNING 'Order ID generation: User with id % not found in public.users table. Trying auth.users...', NEW.product_owner_id;
        
        -- Try to get name from auth.users as fallback
        SELECT 
            COALESCE((raw_user_meta_data->>'name')::TEXT, (raw_user_meta_data->>'full_name')::TEXT, ''),
            COALESCE((raw_user_meta_data->>'full_name')::TEXT, (raw_user_meta_data->>'name')::TEXT, '')
        INTO merchant_name, merchant_store_name
        FROM auth.users
        WHERE id = NEW.product_owner_id;
        
        -- If still not found, log error
        IF NOT FOUND THEN
            RAISE WARNING 'Order ID generation: User with id % not found in auth.users either!', NEW.product_owner_id;
            merchant_name := NULL;
            merchant_store_name := NULL;
            merchant_trade_license := NULL;
        ELSE
            -- Found in auth.users but not in public.users - profile might not be created
            RAISE WARNING 'Order ID generation: User % found in auth.users but not in public.users. Profile may not be created. Name: %', 
                NEW.product_owner_id, merchant_name;
            merchant_trade_license := NULL;
        END IF;
    ELSE
        -- User found in public.users, check if data is missing
        IF merchant_store_name IS NULL AND merchant_name IS NULL THEN
            RAISE WARNING 'Order ID generation: User % found in public.users but both store_name and name are NULL', NEW.product_owner_id;
        ELSIF merchant_trade_license IS NULL OR TRIM(merchant_trade_license) = '' THEN
            RAISE WARNING 'Order ID generation: User % found but trade_license is NULL or empty. Store: %, Name: %', 
                NEW.product_owner_id, merchant_store_name, merchant_name;
        END IF;
    END IF;
    
    -- Get prefix from store_name (or merchant name if store_name is too short)
    prefix := get_store_name_prefix(merchant_store_name, merchant_name);
    
    -- Get last 3 digits from trade_license
    license_suffix := get_trade_license_suffix(merchant_trade_license);
    
    -- Build order prefix: prefix + license_suffix (e.g., "AT341" or "AT" if no license)
    IF license_suffix != '' THEN
        order_prefix := prefix || license_suffix;
    ELSE
        -- If no trade_license, use only prefix (format will be "AT-001")
        order_prefix := prefix;
    END IF;
    
    -- Find the highest number for this order_prefix
    -- Sequential number is per merchant (per prefix + license combination)
    -- Format: PREFIX + LICENSE + "-" + NUMBER (e.g., "AT341-001") or PREFIX + "-" + NUMBER (e.g., "AT-001")
    SELECT COALESCE(
        MAX(
            CAST(
                SUBSTRING(
                    order_id 
                    FROM LENGTH(order_prefix) + 2  -- +2 to skip the "-"
                ) AS INTEGER
            )
        ), 
        0
    )
    INTO next_number
    FROM orders
    WHERE order_id LIKE order_prefix || '-%'
    AND order_id ~ ('^' || order_prefix || '-[0-9]+$');
    
    -- Increment the number
    next_number := next_number + 1;
    
    -- Generate order_id: order_prefix + "-" + padded number (e.g., "AT341-001" or "AT-001")
    order_id_value := order_prefix || '-' || LPAD(next_number::TEXT, 3, '0');
    
    NEW.order_id := order_id_value;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 4: Verify the trigger exists and is properly configured
-- The trigger should already exist from the previous migration, but we'll ensure it's correct
DROP TRIGGER IF EXISTS trigger_generate_order_id ON orders;

CREATE TRIGGER trigger_generate_order_id
    BEFORE INSERT ON orders
    FOR EACH ROW
    WHEN (NEW.order_id IS NULL)
    EXECUTE FUNCTION generate_order_id();

-- Step 5: Verify the migration
SELECT 
    'Order ID format updated' as status,
    'New format: STORE_PREFIX + LICENSE_LAST_3 + "-" + SEQUENTIAL_NUMBER' as format_description;

