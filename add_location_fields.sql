-- Add location fields to users table
-- This script adds country and city fields for better location tracking

-- Add new location fields
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS country VARCHAR(100),
ADD COLUMN IF NOT EXISTS city VARCHAR(100),
ADD COLUMN IF NOT EXISTS personal_address TEXT,
ADD COLUMN IF NOT EXISTS pincode VARCHAR(20);

-- Create index on country and city for location-based queries
CREATE INDEX IF NOT EXISTS idx_users_country ON users(country);
CREATE INDEX IF NOT EXISTS idx_users_city ON users(city);
CREATE INDEX IF NOT EXISTS idx_users_pincode ON users(pincode);

-- Create composite index for country and city together
CREATE INDEX IF NOT EXISTS idx_users_location ON users(country, city);

-- Add comment to document the new fields
COMMENT ON COLUMN users.country IS 'Country where the user/business is located';
COMMENT ON COLUMN users.city IS 'City where the user/business is located';
COMMENT ON COLUMN users.personal_address IS 'Personal address of the user (separate from business address)';
COMMENT ON COLUMN users.pincode IS 'Pincode/Postal code of the user location';
