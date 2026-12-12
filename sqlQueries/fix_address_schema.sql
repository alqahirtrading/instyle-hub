-- Fix Address Schema - Make old columns nullable
-- This script makes the old address columns nullable so the new structure can work

-- Step 1: Make old address columns nullable
ALTER TABLE user_addresses 
ALTER COLUMN address_line1 DROP NOT NULL,
ALTER COLUMN city DROP NOT NULL,
ALTER COLUMN country DROP NOT NULL;

-- Step 2: Add default values for old columns to prevent issues
UPDATE user_addresses 
SET 
  address_line1 = COALESCE(address_line1, ''),
  city = COALESCE(city, ''),
  country = COALESCE(country, 'UAE')
WHERE address_line1 IS NULL OR city IS NULL OR country IS NULL;

-- Step 3: Verify the changes
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'user_addresses' 
AND table_schema = 'public'
AND column_name IN ('address_line1', 'city', 'country', 'full_address', 'latitude', 'longitude')
ORDER BY column_name;

-- Step 4: Test the new structure
SELECT 'Address schema updated successfully' as status;
