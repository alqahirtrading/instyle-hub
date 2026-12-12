-- Simple Address Schema Update (without constraint check)
-- This script adds coordinates and single address field to the user_addresses table

-- Step 1: Add new columns to user_addresses table
ALTER TABLE user_addresses 
ADD COLUMN IF NOT EXISTS latitude DECIMAL(10, 8),
ADD COLUMN IF NOT EXISTS longitude DECIMAL(11, 8),
ADD COLUMN IF NOT EXISTS full_address TEXT;

-- Step 2: Create index for location-based queries
CREATE INDEX IF NOT EXISTS idx_user_addresses_location ON user_addresses(latitude, longitude);

-- Step 3: Show the updated table structure
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'user_addresses' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Step 4: Test the new structure
SELECT 'Address schema updated successfully' as status;

-- Step 5: Show sample of existing addresses (if any)
SELECT 
    id,
    name,
    full_address,
    latitude,
    longitude,
    created_at
FROM user_addresses 
LIMIT 5;
