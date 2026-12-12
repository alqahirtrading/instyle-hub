-- Add biometric authentication fields to existing users table
-- Run this command in your Supabase SQL editor

-- Add biometric authentication columns
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS biometric_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS biometric_setup_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS last_biometric_login TIMESTAMP WITH TIME ZONE;

-- Add comments to document the new columns
COMMENT ON COLUMN users.biometric_enabled IS 'Whether user has enabled biometric login';
COMMENT ON COLUMN users.biometric_setup_date IS 'When biometric authentication was set up';
COMMENT ON COLUMN users.last_biometric_login IS 'Last successful biometric login timestamp';

-- Create index on biometric_enabled for faster queries
CREATE INDEX IF NOT EXISTS idx_users_biometric_enabled ON users(biometric_enabled) WHERE biometric_enabled = true;

-- Create index on last_biometric_login for analytics
CREATE INDEX IF NOT EXISTS idx_users_last_biometric_login ON users(last_biometric_login) WHERE last_biometric_login IS NOT NULL;
