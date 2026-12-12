-- Migration: Add unique constraint on phone column to prevent duplicate accounts
-- Date: 2024-12-19
-- Description: Adds unique constraint on phone column to ensure no duplicate accounts by mobile number

-- First, check if there are any existing duplicate phone numbers
-- If duplicates exist, they should be resolved before running this migration
DO $$
DECLARE
    duplicate_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO duplicate_count
    FROM (
        SELECT phone, COUNT(*) as cnt
        FROM users
        WHERE phone IS NOT NULL
        GROUP BY phone
        HAVING COUNT(*) > 1
    ) duplicates;
    
    IF duplicate_count > 0 THEN
        RAISE EXCEPTION 'Found % duplicate phone numbers. Please resolve duplicates before adding unique constraint.', duplicate_count;
    END IF;
END $$;

-- Create a partial unique index on phone column (only for non-NULL values)
-- This allows multiple NULLs while ensuring uniqueness for provided phone numbers
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_unique 
ON users(phone) 
WHERE phone IS NOT NULL;

-- Add comment to document the constraint
COMMENT ON INDEX idx_users_phone_unique IS 'Ensures phone number uniqueness to prevent duplicate accounts';

-- Verify the migration
SELECT 
    indexname, 
    indexdef 
FROM pg_indexes 
WHERE tablename = 'users' 
AND indexname = 'idx_users_phone_unique';
