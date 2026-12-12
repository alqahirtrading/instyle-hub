-- Fix Orders Address Foreign Key Relationship
-- This script adds the missing foreign key constraint between orders and user_addresses tables

-- Step 1: Check if the foreign key constraint already exists
SELECT 
    tc.constraint_name,
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM 
    information_schema.table_constraints AS tc 
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
      AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND tc.table_name = 'orders'
    AND kcu.column_name = 'delivery_address_id';

-- Step 2: Add the foreign key constraint if it doesn't exist
DO $$
BEGIN
    -- Check if the foreign key constraint already exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_type = 'FOREIGN KEY' 
        AND table_name = 'orders' 
        AND constraint_name LIKE '%delivery_address_id%'
    ) THEN
        -- Add the foreign key constraint
        ALTER TABLE orders 
        ADD CONSTRAINT fk_orders_delivery_address 
        FOREIGN KEY (delivery_address_id) 
        REFERENCES user_addresses(id) 
        ON DELETE SET NULL;
        
        RAISE NOTICE 'Foreign key constraint added successfully';
    ELSE
        RAISE NOTICE 'Foreign key constraint already exists';
    END IF;
END $$;

-- Step 3: Verify the foreign key constraint was added
SELECT 
    tc.constraint_name,
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM 
    information_schema.table_constraints AS tc 
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
      AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND tc.table_name = 'orders'
    AND kcu.column_name = 'delivery_address_id';

-- Step 4: Test the relationship by checking if we can join the tables
SELECT 
    o.id as order_id,
    o.order_number,
    o.status,
    o.delivery_address_id,
    ua.id as address_id,
    ua.name as address_name,
    ua.full_address
FROM orders o
LEFT JOIN user_addresses ua ON o.delivery_address_id = ua.id
LIMIT 5;

-- Step 5: Success message
SELECT 'Orders and user_addresses foreign key relationship fixed successfully' as status;
