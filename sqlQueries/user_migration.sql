-- Migration script to safely add new fields to users table
-- This handles existing data that might violate new constraints

-- Step 1: Add new fields without constraints first
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS city VARCHAR(100),
ADD COLUMN IF NOT EXISTS country VARCHAR(100),
ADD COLUMN IF NOT EXISTS store_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS business_type VARCHAR(20),
ADD COLUMN IF NOT EXISTS trade_license VARCHAR(255),
ADD COLUMN IF NOT EXISTS vat_number VARCHAR(100),
ADD COLUMN IF NOT EXISTS bank_account_details TEXT;

-- Step 2: Update existing merchant records to have default business_type
-- This prevents constraint violations
UPDATE users 
SET business_type = 'individual' 
WHERE user_type = 'merchant' AND business_type IS NULL;

-- Step 3: Update existing merchant records to have default store_name
-- This prevents constraint violations
UPDATE users 
SET store_name = CONCAT(name, '''s Store') 
WHERE user_type = 'merchant' AND store_name IS NULL;

-- Step 4: Now add the CHECK constraint for business_type
ALTER TABLE users 
ADD CONSTRAINT check_business_type_values 
CHECK (business_type IS NULL OR business_type IN ('individual', 'company'));

-- Step 5: Add the constraint for business fields (only after data is updated)
ALTER TABLE users 
ADD CONSTRAINT check_business_fields_for_merchants 
CHECK (
    (user_type = 'merchant' AND business_type IS NOT NULL) OR 
    (user_type = 'customer' AND business_type IS NULL)
);

-- Step 6: Add the constraint for store name (only after data is updated)
ALTER TABLE users 
ADD CONSTRAINT check_store_name_for_merchants 
CHECK (
    (user_type = 'merchant' AND store_name IS NOT NULL) OR 
    (user_type = 'customer' AND store_name IS NULL)
);

-- Step 7: Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_users_city ON users(city);
CREATE INDEX IF NOT EXISTS idx_users_country ON users(country);
CREATE INDEX IF NOT EXISTS idx_users_store_name ON users(store_name);
CREATE INDEX IF NOT EXISTS idx_users_business_type ON users(business_type);

-- Step 8: Add comments to document the new fields
COMMENT ON COLUMN users.city IS 'City for delivery address (customers) or business location (merchants)';
COMMENT ON COLUMN users.country IS 'Country for delivery address (customers) or business location (merchants)';
COMMENT ON COLUMN users.store_name IS 'Store or brand name for merchants';
COMMENT ON COLUMN users.business_type IS 'Business type: individual or company (merchants only)';
COMMENT ON COLUMN users.trade_license IS 'Trade license number or certificate (merchants only)';
COMMENT ON COLUMN users.vat_number IS 'VAT or tax number (merchants only)';
COMMENT ON COLUMN users.bank_account_details IS 'Bank account information for payments (merchants only)';

-- Verification queries to check the migration
-- Run these to verify the migration was successful:

-- Check if all merchants have business_type set
-- SELECT COUNT(*) as merchants_without_business_type 
-- FROM users 
-- WHERE user_type = 'merchant' AND business_type IS NULL;

-- Check if all merchants have store_name set
-- SELECT COUNT(*) as merchants_without_store_name 
-- FROM users 
-- WHERE user_type = 'merchant' AND store_name IS NULL;

-- View all merchant records
-- SELECT id, name, user_type, business_type, store_name 
-- FROM users 
-- WHERE user_type = 'merchant';

-- View all customer records
-- SELECT id, name, user_type, business_type, store_name 
-- FROM users 
-- WHERE user_type = 'customer';
