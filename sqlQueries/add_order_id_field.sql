-- Migration script to add order_id field to orders table
-- order_id format: First letter(s) of each word in merchant name (max 3 chars) + sequential number (e.g., "JS001", "MAK1234", "JO001")

-- Step 1: Add order_id column if it doesn't exist
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS order_id VARCHAR(50);

-- Step 2: Create index on order_id for better performance
CREATE INDEX IF NOT EXISTS idx_orders_order_id ON orders(order_id);

-- Step 3: Create function to generate order_id prefix from merchant name
-- Extracts first letter of each word (max 3 characters)
CREATE OR REPLACE FUNCTION get_merchant_prefix(merchant_name TEXT)
RETURNS TEXT AS $$
DECLARE
    words TEXT[];
    word TEXT;
    prefix TEXT := '';
    first_letter TEXT;
    word_count INTEGER;
    max_chars INTEGER := 3; -- Maximum prefix length
BEGIN
    -- Handle NULL or empty names
    IF merchant_name IS NULL OR TRIM(merchant_name) = '' THEN
        RETURN 'XX';
    END IF;
    
    -- Split name into words by spaces and normalize
    -- Remove extra spaces and split
    words := string_to_array(TRIM(REGEXP_REPLACE(merchant_name, '\s+', ' ', 'g')), ' ');
    
    -- Count valid words (non-empty, non-null)
    word_count := 0;
    FOR i IN 1..array_length(words, 1) LOOP
        IF words[i] IS NOT NULL AND TRIM(words[i]) != '' THEN
            word_count := word_count + 1;
        END IF;
    END LOOP;
    
    -- If no valid words, return default
    IF word_count = 0 THEN
        RETURN 'XX';
    END IF;
    
    -- If only one word, use first 2 letters
    IF word_count = 1 THEN
        -- Find the first valid word
        FOR i IN 1..array_length(words, 1) LOOP
            word := TRIM(words[i]);
            IF word IS NOT NULL AND word != '' THEN
                word := UPPER(word);
                -- Remove non-alphabetic characters
                word := REGEXP_REPLACE(word, '[^A-Z]', '', 'g');
                IF LENGTH(word) >= 2 THEN
                    RETURN SUBSTRING(word FROM 1 FOR 2);
                ELSIF LENGTH(word) = 1 THEN
                    RETURN word || 'X';
                ELSE
                    RETURN 'XX';
                END IF;
            END IF;
        END LOOP;
        -- Fallback if somehow no valid word found
        RETURN 'XX';
    END IF;
    
    -- Multiple words: extract first letter of each word (up to max_chars)
    -- Iterate through all words but only process valid ones
    FOR i IN 1..array_length(words, 1) LOOP
        -- Stop if we've reached max_chars
        IF LENGTH(prefix) >= max_chars THEN
            EXIT;
        END IF;
        
        word := TRIM(words[i]);
        -- Skip empty words
        IF word IS NULL OR word = '' THEN
            CONTINUE;
        END IF;
        
        -- Get first alphabetic character
        first_letter := UPPER(SUBSTRING(word FROM '[A-Za-z]'));
        
        -- If we found a valid letter, add it to prefix
        IF first_letter IS NOT NULL AND first_letter != '' THEN
            prefix := prefix || first_letter;
        END IF;
    END LOOP;
    
    -- If we didn't get any valid letters, return default
    IF prefix = '' OR LENGTH(prefix) = 0 THEN
        RETURN 'XX';
    END IF;
    
    -- If we only got one letter, pad it
    IF LENGTH(prefix) = 1 THEN
        RETURN prefix || 'X';
    END IF;
    
    RETURN prefix;
END;
$$ LANGUAGE plpgsql;

-- Step 4: Create function to generate order_id
CREATE OR REPLACE FUNCTION generate_order_id()
RETURNS TRIGGER AS $$
DECLARE
    merchant_name TEXT;
    prefix TEXT;
    next_number INTEGER;
    order_id_value TEXT;
BEGIN
    -- Skip if order_id is already set
    IF NEW.order_id IS NOT NULL THEN
        RETURN NEW;
    END IF;
    
    -- Get merchant name from public.users table
    SELECT u.name INTO merchant_name
    FROM public.users u
    WHERE u.id = NEW.product_owner_id;
    
    -- Get prefix from merchant name
    prefix := get_merchant_prefix(merchant_name);
    
    -- Find the highest number for this prefix (handle variable-length prefixes)
    SELECT COALESCE(MAX(CAST(SUBSTRING(order_id FROM LENGTH(prefix) + 1) AS INTEGER)), 0)
    INTO next_number
    FROM orders
    WHERE order_id LIKE prefix || '%'
    AND order_id ~ ('^' || prefix || '[0-9]+$');
    
    -- Increment the number
    next_number := next_number + 1;
    
    -- Generate order_id: prefix + padded number (3-4 digits)
    IF next_number < 1000 THEN
        order_id_value := prefix || LPAD(next_number::TEXT, 3, '0');
    ELSE
        order_id_value := prefix || next_number::TEXT;
    END IF;
    
    NEW.order_id := order_id_value;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 5: Populate order_id for existing orders
DO $$
DECLARE
    order_record RECORD;
    merchant_name TEXT;
    prefix TEXT;
    next_number INTEGER;
    order_id_value TEXT;
    merchant_prefix_map JSONB := '{}'::JSONB;
BEGIN
    -- Process orders in chronological order
    FOR order_record IN 
        SELECT o.id, o.product_owner_id, o.created_at
        FROM orders o
        WHERE o.order_id IS NULL
        ORDER BY o.created_at ASC
    LOOP
        -- Get merchant name from public.users table
        SELECT u.name INTO merchant_name
        FROM public.users u
        WHERE u.id = order_record.product_owner_id;
        
        -- Get prefix
        prefix := get_merchant_prefix(merchant_name);
        
        -- Get or initialize counter for this prefix
        IF merchant_prefix_map ? prefix THEN
            next_number := (merchant_prefix_map->>prefix)::INTEGER + 1;
        ELSE
            -- Find existing max for this prefix (handle variable-length prefixes)
            SELECT COALESCE(MAX(CAST(SUBSTRING(order_id FROM LENGTH(prefix) + 1) AS INTEGER)), 0)
            INTO next_number
            FROM orders
            WHERE order_id LIKE prefix || '%'
            AND order_id ~ ('^' || prefix || '[0-9]+$');
            next_number := next_number + 1;
        END IF;
        
        -- Generate order_id
        IF next_number < 1000 THEN
            order_id_value := prefix || LPAD(next_number::TEXT, 3, '0');
        ELSE
            order_id_value := prefix || next_number::TEXT;
        END IF;
        
        -- Update the order
        UPDATE orders
        SET order_id = order_id_value
        WHERE id = order_record.id;
        
        -- Update the map
        merchant_prefix_map := jsonb_set(merchant_prefix_map, ARRAY[prefix], to_jsonb(next_number));
    END LOOP;
    
    RAISE NOTICE 'Populated order_id for existing orders';
END $$;

-- Step 6: Add unique constraint on order_id
DO $$
BEGIN
    -- First, check if there are any duplicates and handle them
    UPDATE orders o1
    SET order_id = order_id || '-' || SUBSTRING(o1.id::TEXT FROM 1 FOR 8)
    WHERE EXISTS (
        SELECT 1 FROM orders o2
        WHERE o2.order_id = o1.order_id
        AND o2.id != o1.id
        AND o2.created_at > o1.created_at
    );
    
    -- Now add unique constraint
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'orders_order_id_unique'
    ) THEN
        ALTER TABLE orders ADD CONSTRAINT orders_order_id_unique UNIQUE (order_id);
    END IF;
END $$;

-- Step 7: Make order_id NOT NULL after populating
ALTER TABLE orders 
ALTER COLUMN order_id SET NOT NULL;

-- Step 8: Create trigger to auto-generate order_id for new orders
DROP TRIGGER IF EXISTS trigger_generate_order_id ON orders;

CREATE TRIGGER trigger_generate_order_id
    BEFORE INSERT ON orders
    FOR EACH ROW
    WHEN (NEW.order_id IS NULL)
    EXECUTE FUNCTION generate_order_id();

-- Step 9: Verify the migration
SELECT 
    'Migration completed' as status,
    COUNT(*) as total_orders,
    COUNT(order_id) as orders_with_order_id,
    COUNT(CASE WHEN order_id IS NULL THEN 1 END) as orders_without_order_id
FROM orders;

-- Step 10: Show sample order_ids
SELECT 
    id,
    order_id,
    order_number,
    product_owner_id,
    created_at
FROM orders
ORDER BY created_at DESC
LIMIT 10;

