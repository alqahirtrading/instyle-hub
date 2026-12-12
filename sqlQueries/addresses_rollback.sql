-- Rollback script for addresses table
-- Use this if you need to undo the addresses table creation

-- Step 1: Drop triggers first
DROP TRIGGER IF EXISTS trigger_update_user_addresses_updated_at ON user_addresses;
DROP TRIGGER IF EXISTS trigger_ensure_single_default_address ON user_addresses;

-- Step 2: Drop functions
DROP FUNCTION IF EXISTS ensure_single_default_address();

-- Step 3: Drop RLS policies
DROP POLICY IF EXISTS "Users can view their own addresses" ON user_addresses;
DROP POLICY IF EXISTS "Users can insert their own addresses" ON user_addresses;
DROP POLICY IF EXISTS "Users can update their own addresses" ON user_addresses;
DROP POLICY IF EXISTS "Users can delete their own addresses" ON user_addresses;

-- Step 4: Drop indexes
DROP INDEX IF EXISTS idx_user_addresses_user_id;
DROP INDEX IF EXISTS idx_user_addresses_default;
DROP INDEX IF EXISTS idx_user_addresses_city;
DROP INDEX IF EXISTS idx_user_addresses_country;

-- Step 5: Drop the table
DROP TABLE IF EXISTS user_addresses;

-- Step 6: Also rollback user table changes if needed
-- Uncomment the following lines if you want to remove the new user fields as well

-- ALTER TABLE users DROP CONSTRAINT IF EXISTS check_business_fields_for_merchants;
-- ALTER TABLE users DROP CONSTRAINT IF EXISTS check_store_name_for_merchants;
-- ALTER TABLE users DROP CONSTRAINT IF EXISTS check_business_type_values;

-- DROP INDEX IF EXISTS idx_users_city;
-- DROP INDEX IF EXISTS idx_users_country;
-- DROP INDEX IF EXISTS idx_users_store_name;
-- DROP INDEX IF EXISTS idx_users_business_type;

-- ALTER TABLE users DROP COLUMN IF EXISTS city;
-- ALTER TABLE users DROP COLUMN IF EXISTS country;
-- ALTER TABLE users DROP COLUMN IF EXISTS store_name;
-- ALTER TABLE users DROP COLUMN IF EXISTS business_type;
-- ALTER TABLE users DROP COLUMN IF EXISTS trade_license;
-- ALTER TABLE users DROP COLUMN IF EXISTS vat_number;
-- ALTER TABLE users DROP COLUMN IF EXISTS bank_account_details;
