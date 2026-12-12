-- Rollback script to remove new fields from users table
-- Use this if you need to undo the migration

-- Step 1: Drop the constraints first
ALTER TABLE users DROP CONSTRAINT IF EXISTS check_business_fields_for_merchants;
ALTER TABLE users DROP CONSTRAINT IF EXISTS check_store_name_for_merchants;
ALTER TABLE users DROP CONSTRAINT IF EXISTS check_business_type_values;

-- Step 2: Drop the indexes
DROP INDEX IF EXISTS idx_users_city;
DROP INDEX IF EXISTS idx_users_country;
DROP INDEX IF EXISTS idx_users_store_name;
DROP INDEX IF EXISTS idx_users_business_type;

-- Step 3: Drop the new columns
ALTER TABLE users DROP COLUMN IF EXISTS city;
ALTER TABLE users DROP COLUMN IF EXISTS country;
ALTER TABLE users DROP COLUMN IF EXISTS store_name;
ALTER TABLE users DROP COLUMN IF EXISTS business_type;
ALTER TABLE users DROP COLUMN IF EXISTS trade_license;
ALTER TABLE users DROP COLUMN IF EXISTS vat_number;
ALTER TABLE users DROP COLUMN IF EXISTS bank_account_details;

-- Verification query to confirm rollback
-- SELECT column_name, data_type 
-- FROM information_schema.columns 
-- WHERE table_name = 'users' 
-- ORDER BY ordinal_position;
