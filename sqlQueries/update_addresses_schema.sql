-- Update User Addresses Schema for Google Places Integration
-- This script adds coordinates and single address field to the user_addresses table

-- Step 1: Add new columns to user_addresses table
ALTER TABLE user_addresses 
ADD COLUMN IF NOT EXISTS latitude DECIMAL(10, 8),
ADD COLUMN IF NOT EXISTS longitude DECIMAL(11, 8),
ADD COLUMN IF NOT EXISTS full_address TEXT;

-- Step 2: Create index for location-based queries
CREATE INDEX IF NOT EXISTS idx_user_addresses_location ON user_addresses(latitude, longitude);

-- Step 3: Add check constraint for valid coordinates
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'check_valid_coordinates' 
        AND conrelid = 'user_addresses'::regclass
    ) THEN
        ALTER TABLE user_addresses 
        ADD CONSTRAINT check_valid_coordinates 
        CHECK (
            (latitude IS NULL AND longitude IS NULL) OR 
            (latitude IS NOT NULL AND longitude IS NOT NULL AND 
             latitude BETWEEN -90 AND 90 AND 
             longitude BETWEEN -180 AND 180)
        );
    END IF;
END $$;

-- Step 4: Update existing addresses to combine address fields into full_address
-- (This will be done by the application when addresses are updated)

-- Step 5: Show the updated table structure
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'user_addresses' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Step 6: Test the new structure
SELECT 'Address schema updated successfully' as status;
