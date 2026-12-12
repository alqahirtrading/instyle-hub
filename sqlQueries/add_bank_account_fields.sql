-- Add bank account fields to users table for merchant bank account details
-- This script adds the necessary columns to store detailed bank account information

-- Add bank account fields to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(50);
ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_account_name VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_name VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_address TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_ifsc_code VARCHAR(20);

-- Add comments to document the purpose of each field
COMMENT ON COLUMN users.bank_account_number IS 'Bank account number for merchant payments';
COMMENT ON COLUMN users.bank_account_name IS 'Name of the account holder';
COMMENT ON COLUMN users.bank_name IS 'Name of the bank';
COMMENT ON COLUMN users.bank_address IS 'Address of the bank branch';
COMMENT ON COLUMN users.bank_ifsc_code IS 'IFSC code of the bank branch';

-- Create indexes for better performance on bank-related queries
CREATE INDEX IF NOT EXISTS idx_users_bank_account_number ON users(bank_account_number) WHERE bank_account_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_bank_name ON users(bank_name) WHERE bank_name IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_bank_ifsc_code ON users(bank_ifsc_code) WHERE bank_ifsc_code IS NOT NULL;

-- Update RLS policies to allow users to manage their own bank account details
-- (The existing policies should already cover this, but let's ensure they do)

-- Verify that users can update their own bank account details
-- This should already be covered by the existing "Users can update own data" policy
-- but let's make sure the new fields are included

-- Check existing policies (this is just for reference - the existing policies should work)
-- SELECT * FROM pg_policies WHERE tablename = 'users';

-- Optional: Create a view for merchant bank account information (for admin purposes)
CREATE OR REPLACE VIEW merchant_bank_details AS
SELECT 
    id,
    email,
    name,
    store_name,
    business_type,
    bank_account_number,
    bank_account_name,
    bank_name,
    bank_address,
    bank_ifsc_code,
    created_at,
    updated_at
FROM users 
WHERE user_type = 'merchant' 
AND (bank_account_number IS NOT NULL OR bank_name IS NOT NULL);

-- Grant access to the view (adjust permissions as needed)
-- GRANT SELECT ON merchant_bank_details TO authenticated;

-- Optional: Create a function to validate IFSC code format (Indian banks)
CREATE OR REPLACE FUNCTION validate_ifsc_code(ifsc_code TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    -- Basic IFSC code validation: 4 letters + 7 alphanumeric characters
    IF ifsc_code IS NULL OR ifsc_code = '' THEN
        RETURN TRUE; -- Allow empty values
    END IF;
    
    -- Check format: 4 letters followed by 7 alphanumeric characters
    IF LENGTH(ifsc_code) = 11 AND 
       ifsc_code ~ '^[A-Z]{4}[0-9A-Z]{7}$' THEN
        RETURN TRUE;
    END IF;
    
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql;

-- Add check constraint for IFSC code format (optional - can be removed if too restrictive)
-- ALTER TABLE users ADD CONSTRAINT check_ifsc_format 
-- CHECK (bank_ifsc_code IS NULL OR validate_ifsc_code(bank_ifsc_code));

-- Create a trigger to automatically update the updated_at timestamp when bank details change
CREATE OR REPLACE FUNCTION update_bank_details_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if any bank-related fields have changed
    IF OLD.bank_account_number IS DISTINCT FROM NEW.bank_account_number OR
       OLD.bank_account_name IS DISTINCT FROM NEW.bank_account_name OR
       OLD.bank_name IS DISTINCT FROM NEW.bank_name OR
       OLD.bank_address IS DISTINCT FROM NEW.bank_address OR
       OLD.bank_ifsc_code IS DISTINCT FROM NEW.bank_ifsc_code THEN
        NEW.updated_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for bank details updates
DROP TRIGGER IF EXISTS trigger_update_bank_details_updated_at ON users;
CREATE TRIGGER trigger_update_bank_details_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_bank_details_updated_at();

-- Optional: Create a function to get formatted bank account details
CREATE OR REPLACE FUNCTION get_formatted_bank_details(user_id UUID)
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'account_number', bank_account_number,
        'account_name', bank_account_name,
        'bank_name', bank_name,
        'bank_address', bank_address,
        'ifsc_code', bank_ifsc_code
    ) INTO result
    FROM users 
    WHERE id = user_id AND user_type = 'merchant';
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission on the function
-- GRANT EXECUTE ON FUNCTION get_formatted_bank_details(UUID) TO authenticated;
