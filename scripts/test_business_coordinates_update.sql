-- Test script to verify business coordinates update functionality
-- Run this to test if coordinates can be updated

-- First, let's check the current structure
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'users' 
AND column_name IN ('business_latitude', 'business_longitude');

-- Check if there are any merchants with coordinates
SELECT 
    id,
    name,
    user_type,
    store_name,
    business_latitude,
    business_longitude,
    created_at
FROM users 
WHERE user_type = 'merchant'
ORDER BY created_at DESC;

-- Test updating business coordinates for a merchant
-- First, let's get an actual merchant user ID to test with
DO $$
DECLARE
    merchant_id UUID;
BEGIN
    -- Get the first merchant user ID
    SELECT id INTO merchant_id 
    FROM users 
    WHERE user_type = 'merchant' 
    LIMIT 1;
    
    IF merchant_id IS NOT NULL THEN
        -- Update the business coordinates for this merchant
        UPDATE users 
        SET 
            business_latitude = 25.1972,
            business_longitude = 55.2744,
            updated_at = NOW()
        WHERE id = merchant_id;
        
        RAISE NOTICE 'Updated business coordinates for merchant ID: %', merchant_id;
    ELSE
        RAISE NOTICE 'No merchant users found to test with';
    END IF;
END $$;

-- Show the updated merchant data
SELECT 
    id,
    name,
    user_type,
    store_name,
    business_latitude,
    business_longitude,
    updated_at
FROM users 
WHERE user_type = 'merchant'
ORDER BY updated_at DESC;

-- Check RLS policies on the users table
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'users';

-- Test RLS policy enforcement by trying to update as different users
-- This will help identify if RLS is blocking the updates
SELECT 
    'RLS Policy Test' as test_type,
    policyname,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'users' 
AND cmd = 'UPDATE';

-- Check if the business coordinates columns have any constraints
SELECT 
    conname,
    contype,
    pg_get_constraintdef(oid) as constraint_definition
FROM pg_constraint 
WHERE conrelid = 'users'::regclass 
AND contype IN ('c', 'f', 'p', 'u');

-- Test inserting a new merchant with coordinates
INSERT INTO users (
    id,
    email,
    name,
    phone,
    address,
    is_client,
    user_type,
    store_name,
    business_type,
    business_latitude,
    business_longitude
) VALUES (
    gen_random_uuid(),
    'test-merchant@example.com',
    'Test Merchant',
    '+971501234567',
    'Dubai Mall, Dubai, UAE',
    false,
    'merchant',
    'Test Store',
    'individual',
    25.1972,
    55.2744
) RETURNING id, name, business_latitude, business_longitude;

-- Test updating coordinates for any merchant (if any exist)
UPDATE users 
SET 
    business_latitude = 25.1972,
    business_longitude = 55.2744,
    updated_at = NOW()
WHERE user_type = 'merchant' 
AND (business_latitude IS NULL OR business_longitude IS NULL)
RETURNING id, name, business_latitude, business_longitude, updated_at;
