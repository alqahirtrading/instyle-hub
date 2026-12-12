-- Migration: Add pincode support to user_addresses table
-- This migration ensures the postal_code column exists and is properly configured
-- Note: The postal_code column already exists in the schema, but this migration
-- ensures it's properly set up and can be used for pincode data

-- Check if postal_code column exists, if not add it
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'user_addresses' 
        AND column_name = 'postal_code'
    ) THEN
        ALTER TABLE user_addresses 
        ADD COLUMN postal_code VARCHAR(20);
        
        COMMENT ON COLUMN user_addresses.postal_code IS 'Postal/ZIP code (pincode) - optional field for address';
    END IF;
END $$;

-- Update existing addresses if needed (optional - uncomment if you want to migrate existing data)
-- UPDATE user_addresses 
-- SET postal_code = NULL 
-- WHERE postal_code IS NULL;

-- Add index for postal_code if it doesn't exist (optional, for better query performance)
CREATE INDEX IF NOT EXISTS idx_user_addresses_postal_code 
ON user_addresses(postal_code) 
WHERE postal_code IS NOT NULL;

-- Verify the column exists and is properly configured
SELECT 
    column_name, 
    data_type, 
    character_maximum_length,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'user_addresses' 
AND column_name = 'postal_code';

