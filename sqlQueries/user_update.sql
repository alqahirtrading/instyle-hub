-- Add new fields to users table for enhanced registration forms
-- These fields support both customer and merchant registration flows

-- Add city and country fields (for both customers and merchants)
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS city VARCHAR(100),
ADD COLUMN IF NOT EXISTS country VARCHAR(100);

-- Add merchant-specific fields
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS store_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS business_type VARCHAR(20) CHECK (business_type IN ('individual', 'company')),
ADD COLUMN IF NOT EXISTS trade_license VARCHAR(255),
ADD COLUMN IF NOT EXISTS vat_number VARCHAR(100),
ADD COLUMN IF NOT EXISTS bank_account_details TEXT;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_users_city ON users(city);
CREATE INDEX IF NOT EXISTS idx_users_country ON users(country);
CREATE INDEX IF NOT EXISTS idx_users_store_name ON users(store_name);
CREATE INDEX IF NOT EXISTS idx_users_business_type ON users(business_type);

-- Add comments to document the new fields
COMMENT ON COLUMN users.city IS 'City for delivery address (customers) or business location (merchants)';
COMMENT ON COLUMN users.country IS 'Country for delivery address (customers) or business location (merchants)';
COMMENT ON COLUMN users.store_name IS 'Store or brand name for merchants';
COMMENT ON COLUMN users.business_type IS 'Business type: individual or company (merchants only)';
COMMENT ON COLUMN users.trade_license IS 'Trade license number or certificate (merchants only)';
COMMENT ON COLUMN users.vat_number IS 'VAT or tax number (merchants only)';
COMMENT ON COLUMN users.bank_account_details IS 'Bank account information for payments (merchants only)';

-- Update the existing trigger to handle the new fields
-- The existing update_updated_at_column() function and trigger will automatically work with new fields

-- Optional: Add a constraint to ensure business_type is only set for merchants
ALTER TABLE users 
ADD CONSTRAINT check_business_fields_for_merchants 
CHECK (
    (user_type = 'merchant' AND business_type IS NOT NULL) OR 
    (user_type = 'customer' AND business_type IS NULL)
);

-- Optional: Add a constraint to ensure store_name is only set for merchants
ALTER TABLE users 
ADD CONSTRAINT check_store_name_for_merchants 
CHECK (
    (user_type = 'merchant' AND store_name IS NOT NULL) OR 
    (user_type = 'customer' AND store_name IS NULL)
);

-- Update RLS policies to include new fields
-- The existing policies will automatically apply to new columns
-- No additional policy changes needed since we're using auth.uid() = id

-- Example queries for testing the new fields:

-- Insert a customer with new fields
-- INSERT INTO users (id, email, name, phone, address, city, country, is_client, user_type) 
-- VALUES (auth.uid(), 'customer@example.com', 'John Doe', '+1234567890', '123 Main St', 'New York', 'USA', true, 'customer');

-- Insert a merchant with new fields
-- INSERT INTO users (id, email, name, phone, address, city, country, store_name, business_type, trade_license, vat_number, bank_account_details, is_client, user_type) 
-- VALUES (auth.uid(), 'merchant@example.com', 'Jane Smith', '+1234567890', '456 Business Ave', 'Los Angeles', 'USA', 'Smith Enterprises', 'company', 'TL123456', 'VAT789012', 'Bank: ABC Bank, Account: 123456789', false, 'merchant');
