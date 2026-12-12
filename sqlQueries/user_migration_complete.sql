-- Complete migration script for users and addresses
-- This script updates the existing users table and creates the addresses table

-- Step 1: Add new fields to users table (if they don't exist)
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS city VARCHAR(100),
ADD COLUMN IF NOT EXISTS country VARCHAR(100),
ADD COLUMN IF NOT EXISTS store_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS business_type VARCHAR(20),
ADD COLUMN IF NOT EXISTS trade_license VARCHAR(255),
ADD COLUMN IF NOT EXISTS vat_number VARCHAR(100),
ADD COLUMN IF NOT EXISTS bank_account_details TEXT;

-- Step 2: Update existing merchant records to have default business_type
UPDATE users 
SET business_type = 'individual' 
WHERE user_type = 'merchant' AND business_type IS NULL;

-- Step 3: Update existing merchant records to have default store_name
UPDATE users 
SET store_name = CONCAT(name, '''s Store') 
WHERE user_type = 'merchant' AND store_name IS NULL;

-- Step 4: Add the CHECK constraint for business_type
ALTER TABLE users 
ADD CONSTRAINT IF NOT EXISTS check_business_type_values 
CHECK (business_type IS NULL OR business_type IN ('individual', 'company'));

-- Step 5: Add the constraint for business fields (only after data is updated)
ALTER TABLE users 
ADD CONSTRAINT IF NOT EXISTS check_business_fields_for_merchants 
CHECK (
    (user_type = 'merchant' AND business_type IS NOT NULL) OR 
    (user_type = 'customer' AND business_type IS NULL)
);

-- Step 6: Add the constraint for store name (only after data is updated)
ALTER TABLE users 
ADD CONSTRAINT IF NOT EXISTS check_store_name_for_merchants 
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

-- Step 9: Create user_addresses table
CREATE TABLE IF NOT EXISTS user_addresses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    address_line1 VARCHAR(255) NOT NULL,
    address_line2 VARCHAR(255),
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100),
    country VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20),
    phone VARCHAR(20),
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Step 10: Create indexes for user_addresses
CREATE INDEX IF NOT EXISTS idx_user_addresses_user_id ON user_addresses(user_id);
CREATE INDEX IF NOT EXISTS idx_user_addresses_default ON user_addresses(user_id, is_default);
CREATE INDEX IF NOT EXISTS idx_user_addresses_city ON user_addresses(city);
CREATE INDEX IF NOT EXISTS idx_user_addresses_country ON user_addresses(country);

-- Step 11: Enable RLS on user_addresses
ALTER TABLE user_addresses ENABLE ROW LEVEL SECURITY;

-- Step 12: Create RLS policies for user_addresses
CREATE POLICY "Users can view their own addresses" ON user_addresses
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own addresses" ON user_addresses
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own addresses" ON user_addresses
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own addresses" ON user_addresses
    FOR DELETE USING (auth.uid() = user_id);

-- Step 13: Create functions and triggers
-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to ensure only one default address per user
CREATE OR REPLACE FUNCTION ensure_single_default_address()
RETURNS TRIGGER AS $$
BEGIN
    -- If setting this address as default, remove default from other addresses
    IF NEW.is_default = TRUE THEN
        UPDATE user_addresses 
        SET is_default = FALSE 
        WHERE user_id = NEW.user_id 
        AND id != NEW.id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 14: Create triggers
CREATE TRIGGER trigger_update_user_addresses_updated_at
    BEFORE UPDATE ON user_addresses
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_ensure_single_default_address
    BEFORE INSERT OR UPDATE ON user_addresses
    FOR EACH ROW
    EXECUTE FUNCTION ensure_single_default_address();

-- Step 15: Add comments to document the user_addresses table
COMMENT ON TABLE user_addresses IS 'Stores delivery addresses for users';
COMMENT ON COLUMN user_addresses.user_id IS 'References the users table';
COMMENT ON COLUMN user_addresses.name IS 'Name for the address (e.g., Home, Office)';
COMMENT ON COLUMN user_addresses.address_line1 IS 'Primary address line';
COMMENT ON COLUMN user_addresses.address_line2 IS 'Secondary address line (optional)';
COMMENT ON COLUMN user_addresses.city IS 'City name';
COMMENT ON COLUMN user_addresses.state IS 'State/province (optional)';
COMMENT ON COLUMN user_addresses.country IS 'Country name';
COMMENT ON COLUMN user_addresses.postal_code IS 'Postal/ZIP code (optional)';
COMMENT ON COLUMN user_addresses.phone IS 'Phone number for delivery (optional)';
COMMENT ON COLUMN user_addresses.is_default IS 'Whether this is the default address for the user';
