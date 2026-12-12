-- Migration: Add SKU auto-generation for products
-- SKU format: [STORE_PREFIX][LICENSE_LAST_3]-[PRODUCT_NAME_PREFIX]-[SEQUENTIAL]
-- Example: "AT341-MAT-001" where AT = first 2 chars of "Ahmad Traders", 341 = last 3 digits of license, MAT = first 3 chars of "Matte Lipstick", 001 = sequential number

-- Step 1: Create helper function to get product name prefix (first 3 uppercase characters)
CREATE OR REPLACE FUNCTION get_product_name_prefix(product_name TEXT)
RETURNS TEXT AS $$
DECLARE
    prefix TEXT := '';
    clean_product_name TEXT;
BEGIN
    -- Clean and normalize product_name
    IF product_name IS NOT NULL AND TRIM(product_name) != '' THEN
        clean_product_name := UPPER(REGEXP_REPLACE(TRIM(product_name), '[^A-Za-z0-9]', '', 'g'));
        
        -- If product_name has 3 or more alphanumeric characters, use first 3
        IF LENGTH(clean_product_name) >= 3 THEN
            RETURN SUBSTRING(clean_product_name FROM 1 FOR 3);
        ELSIF LENGTH(clean_product_name) = 2 THEN
            -- If only 2 characters, pad with X
            RETURN clean_product_name || 'X';
        ELSIF LENGTH(clean_product_name) = 1 THEN
            -- If only 1 character, pad with XX
            RETURN clean_product_name || 'XX';
        END IF;
    END IF;
    
    -- Fallback default if no alphanumeric characters
    RETURN 'XXX';
END;
$$ LANGUAGE plpgsql;

-- Step 2: Create main function to generate product SKU
CREATE OR REPLACE FUNCTION generate_product_sku()
RETURNS TRIGGER AS $$
DECLARE
    merchant_store_name TEXT;
    merchant_name TEXT;
    merchant_trade_license TEXT;
    store_prefix TEXT;
    license_suffix TEXT;
    product_prefix TEXT;
    sku_prefix TEXT; -- Combined prefix: store + license + product (e.g., "AT341-MAT")
    next_number INTEGER;
    sku_value TEXT;
    user_found BOOLEAN := FALSE;
BEGIN
    -- Skip if sku is already set
    IF NEW.sku IS NOT NULL THEN
        RETURN NEW;
    END IF;
    
    -- Get merchant store_name, name, and trade_license from public.users table
    SELECT u.store_name, u.name, u.trade_license 
    INTO merchant_store_name, merchant_name, merchant_trade_license
    FROM public.users u
    WHERE u.id = NEW.user_id;
    
    -- Check if user was found in public.users
    user_found := FOUND;
    
    -- If not found in public.users, try to get at least the name from auth.users
    IF NOT user_found THEN
        RAISE WARNING 'SKU generation: User with id % not found in public.users table. Trying auth.users...', NEW.user_id;
        
        -- Try to get name from auth.users as fallback
        SELECT 
            COALESCE((raw_user_meta_data->>'name')::TEXT, (raw_user_meta_data->>'full_name')::TEXT, ''),
            COALESCE((raw_user_meta_data->>'full_name')::TEXT, (raw_user_meta_data->>'name')::TEXT, '')
        INTO merchant_name, merchant_store_name
        FROM auth.users
        WHERE id = NEW.user_id;
        
        -- If still not found, log error
        IF NOT FOUND THEN
            RAISE WARNING 'SKU generation: User with id % not found in auth.users either!', NEW.user_id;
            merchant_name := NULL;
            merchant_store_name := NULL;
            merchant_trade_license := NULL;
        ELSE
            -- Found in auth.users but not in public.users - profile might not be created
            RAISE WARNING 'SKU generation: User % found in auth.users but not in public.users. Profile may not be created. Name: %', 
                NEW.user_id, merchant_name;
            merchant_trade_license := NULL;
        END IF;
    END IF;
    
    -- Get store prefix using existing function
    store_prefix := get_store_name_prefix(merchant_store_name, merchant_name);
    
    -- Get license suffix using existing function
    license_suffix := get_trade_license_suffix(merchant_trade_license);
    
    -- Get product name prefix
    product_prefix := get_product_name_prefix(NEW.name);
    
    -- Build SKU prefix: store_prefix + license_suffix + "-" + product_prefix
    -- Format: "AT341-MAT" or "AT-MAT" if no license
    IF license_suffix != '' THEN
        sku_prefix := store_prefix || license_suffix || '-' || product_prefix;
    ELSE
        -- If no trade_license, use format without license suffix
        sku_prefix := store_prefix || '-' || product_prefix;
    END IF;
    
    -- Find the highest number for this SKU prefix pattern
    -- Sequential number is per merchant (per prefix + license + product prefix combination)
    -- Format: PREFIX + "-" + NUMBER (e.g., "AT341-MAT-001" or "AT-MAT-001")
    SELECT COALESCE(
        MAX(
            CAST(
                SUBSTRING(
                    sku 
                    FROM LENGTH(sku_prefix) + 2  -- +2 to skip the "-"
                ) AS INTEGER
            )
        ), 
        0
    )
    INTO next_number
    FROM products
    WHERE sku LIKE sku_prefix || '-%'
    AND sku ~ ('^' || sku_prefix || '-[0-9]+$')
    AND user_id = NEW.user_id; -- Ensure we only count SKUs for the same merchant
    
    -- Increment the number
    next_number := next_number + 1;
    
    -- Generate SKU: sku_prefix + "-" + padded number (e.g., "AT341-MAT-001" or "AT-MAT-001")
    sku_value := sku_prefix || '-' || LPAD(next_number::TEXT, 3, '0');
    
    NEW.sku := sku_value;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 3: Create trigger to auto-generate SKU on product INSERT
DROP TRIGGER IF EXISTS trigger_generate_product_sku ON products;

CREATE TRIGGER trigger_generate_product_sku
    BEFORE INSERT ON products
    FOR EACH ROW
    WHEN (NEW.sku IS NULL)
    EXECUTE FUNCTION generate_product_sku();

-- Step 4: Generate SKUs for existing products retroactively
-- Process products in chronological order (by created_at) to maintain sequential numbering
DO $$
DECLARE
    product_record RECORD;
    merchant_store_name TEXT;
    merchant_name TEXT;
    merchant_trade_license TEXT;
    store_prefix TEXT;
    license_suffix TEXT;
    product_prefix TEXT;
    sku_prefix TEXT;
    next_number INTEGER;
    sku_value TEXT;
    user_found BOOLEAN;
BEGIN
    -- Process products in chronological order
    FOR product_record IN 
        SELECT p.id, p.user_id, p.name, p.created_at
        FROM products p
        WHERE p.sku IS NULL
        ORDER BY p.created_at ASC, p.id ASC
    LOOP
        -- Get merchant information
        SELECT u.store_name, u.name, u.trade_license 
        INTO merchant_store_name, merchant_name, merchant_trade_license
        FROM public.users u
        WHERE u.id = product_record.user_id;
        
        user_found := FOUND;
        
        -- If not found in public.users, try auth.users
        IF NOT user_found THEN
            SELECT 
                COALESCE((raw_user_meta_data->>'name')::TEXT, (raw_user_meta_data->>'full_name')::TEXT, ''),
                COALESCE((raw_user_meta_data->>'full_name')::TEXT, (raw_user_meta_data->>'name')::TEXT, '')
            INTO merchant_name, merchant_store_name
            FROM auth.users
            WHERE id = product_record.user_id;
            
            IF NOT FOUND THEN
                merchant_name := NULL;
                merchant_store_name := NULL;
                merchant_trade_license := NULL;
            ELSE
                merchant_trade_license := NULL;
            END IF;
        END IF;
        
        -- Get prefixes
        store_prefix := get_store_name_prefix(merchant_store_name, merchant_name);
        license_suffix := get_trade_license_suffix(merchant_trade_license);
        product_prefix := get_product_name_prefix(product_record.name);
        
        -- Build SKU prefix
        IF license_suffix != '' THEN
            sku_prefix := store_prefix || license_suffix || '-' || product_prefix;
        ELSE
            sku_prefix := store_prefix || '-' || product_prefix;
        END IF;
        
        -- Find the highest number for this SKU prefix pattern for this merchant
        SELECT COALESCE(
            MAX(
                CAST(
                    SUBSTRING(
                        sku 
                        FROM LENGTH(sku_prefix) + 2
                    ) AS INTEGER
                )
            ), 
            0
        )
        INTO next_number
        FROM products
        WHERE sku LIKE sku_prefix || '-%'
        AND sku ~ ('^' || sku_prefix || '-[0-9]+$')
        AND user_id = product_record.user_id;
        
        -- Increment the number
        next_number := next_number + 1;
        
        -- Generate SKU
        sku_value := sku_prefix || '-' || LPAD(next_number::TEXT, 3, '0');
        
        -- Update the product
        UPDATE products
        SET sku = sku_value
        WHERE id = product_record.id;
        
        RAISE NOTICE 'Generated SKU % for product % (merchant: %)', sku_value, product_record.name, product_record.user_id;
    END LOOP;
    
    RAISE NOTICE 'Finished generating SKUs for existing products';
END $$;

-- Step 5: Verify the migration
SELECT 
    'SKU generation setup completed' as status,
    'Format: STORE_PREFIX + LICENSE_LAST_3 + "-" + PRODUCT_NAME_PREFIX + "-" + SEQUENTIAL_NUMBER' as format_description;

-- Show sample of generated SKUs
SELECT 
    id,
    name,
    sku,
    user_id,
    created_at
FROM products
WHERE sku IS NOT NULL
ORDER BY created_at DESC
LIMIT 10;

