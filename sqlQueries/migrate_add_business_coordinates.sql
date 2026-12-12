-- Migration script to add business coordinates to existing users table
-- Run this script if you have an existing users table without these fields

-- Add business coordinates columns if they don't exist
DO $$ 
BEGIN
    -- Add business_latitude column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'users' AND column_name = 'business_latitude') THEN
        ALTER TABLE users ADD COLUMN business_latitude DECIMAL(10, 8);
    END IF;
    
    -- Add business_longitude column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'users' AND column_name = 'business_longitude') THEN
        ALTER TABLE users ADD COLUMN business_longitude DECIMAL(11, 8);
    END IF;
END $$;

-- Create index on business coordinates for location-based queries (only for merchants)
CREATE INDEX IF NOT EXISTS idx_users_business_location ON users(business_latitude, business_longitude) WHERE user_type = 'merchant';

-- Add comments to the new columns
COMMENT ON COLUMN users.business_latitude IS 'Business location latitude for merchants (decimal degrees)';
COMMENT ON COLUMN users.business_longitude IS 'Business location longitude for merchants (decimal degrees)';
