-- Test script to verify business coordinates storage
-- Run this after creating a merchant profile with location

-- Check if the business coordinates columns exist
SELECT 
    column_name, 
    data_type, 
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'users' 
AND column_name IN ('business_latitude', 'business_longitude');

-- View merchant profiles with business coordinates
SELECT 
    id,
    name,
    user_type,
    store_name,
    business_latitude,
    business_longitude,
    business_address,
    created_at
FROM users 
WHERE user_type = 'merchant'
ORDER BY created_at DESC;

-- Test query to find merchants within a certain radius (example: within 10km of Dubai Mall)
-- This is just an example - you can adjust the coordinates and radius
SELECT 
    id,
    name,
    store_name,
    business_latitude,
    business_longitude,
    -- Calculate distance using Haversine formula (simplified)
    ROUND(
        (6371 * acos(
            cos(radians(25.1972)) * cos(radians(business_latitude)) * 
            cos(radians(business_longitude) - radians(55.2744)) + 
            sin(radians(25.1972)) * sin(radians(business_latitude))
        )), 2
    ) as distance_km
FROM users 
WHERE user_type = 'merchant' 
AND business_latitude IS NOT NULL 
AND business_longitude IS NOT NULL
ORDER BY distance_km;

-- Check the index on business coordinates
SELECT 
    indexname,
    indexdef
FROM pg_indexes 
WHERE tablename = 'users' 
AND indexname LIKE '%business_location%';
