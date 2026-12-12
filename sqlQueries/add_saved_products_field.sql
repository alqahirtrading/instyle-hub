-- Add saved_product_ids field to existing users table
-- This migration adds the saved_product_ids JSONB field to store an array of saved product IDs

-- Add the column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'users' 
        AND column_name = 'saved_product_ids'
    ) THEN
        ALTER TABLE users ADD COLUMN saved_product_ids JSONB DEFAULT '[]'::jsonb;
    END IF;
END $$;

-- Create an index on the saved_product_ids field for better performance
CREATE INDEX IF NOT EXISTS idx_users_saved_product_ids ON users USING GIN (saved_product_ids);

-- Add a comment to document the field
COMMENT ON COLUMN users.saved_product_ids IS 'Array of saved product IDs for the user';
