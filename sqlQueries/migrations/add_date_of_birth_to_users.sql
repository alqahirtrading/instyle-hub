-- Migration: Add date_of_birth field to users table
-- Date: 2024-12-19
-- Description: Adds date_of_birth column for customer profiles

-- Add the date_of_birth column to existing users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS date_of_birth DATE;

-- Add comment to the new column
COMMENT ON COLUMN users.date_of_birth IS 'Date of birth for customers';

-- Optional: Create an index on date_of_birth if you plan to query by it frequently
-- CREATE INDEX IF NOT EXISTS idx_users_date_of_birth ON users(date_of_birth);

-- Verify the migration
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'users' AND column_name = 'date_of_birth';
