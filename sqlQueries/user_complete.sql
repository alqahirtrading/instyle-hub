-- Complete users table with enhanced registration fields
-- This includes all fields for both customer and merchant registration flows

CREATE TABLE IF NOT EXISTS users (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    name VARCHAR(255) NOT NULL,
    is_client BOOLEAN DEFAULT true,
    user_type VARCHAR(20) DEFAULT 'customer' CHECK (user_type IN ('customer', 'merchant')),
    
    -- Enhanced fields for both customers and merchants
    city VARCHAR(100),
    country VARCHAR(100),
    
    -- Merchant-specific fields
    store_name VARCHAR(255),
    business_type VARCHAR(20) CHECK (business_type IN ('individual', 'company')),
    trade_license VARCHAR(255),
    vat_number VARCHAR(100),
    bank_account_details TEXT,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_user_type ON users(user_type);
CREATE INDEX IF NOT EXISTS idx_users_city ON users(city);
CREATE INDEX IF NOT EXISTS idx_users_country ON users(country);
CREATE INDEX IF NOT EXISTS idx_users_store_name ON users(store_name);
CREATE INDEX IF NOT EXISTS idx_users_business_type ON users(business_type);

-- Add comments to document all fields
COMMENT ON TABLE users IS 'User profiles for both customers and merchants';
COMMENT ON COLUMN users.id IS 'Unique user identifier (UUID)';
COMMENT ON COLUMN users.email IS 'User email address (unique)';
COMMENT ON COLUMN users.phone IS 'User phone number';
COMMENT ON COLUMN users.address IS 'User address (delivery address for customers, business address for merchants)';
COMMENT ON COLUMN users.name IS 'User full name';
COMMENT ON COLUMN users.is_client IS 'Whether user is a client (customer) or not (merchant)';
COMMENT ON COLUMN users.user_type IS 'User type: customer or merchant';
COMMENT ON COLUMN users.city IS 'City for delivery address (customers) or business location (merchants)';
COMMENT ON COLUMN users.country IS 'Country for delivery address (customers) or business location (merchants)';
COMMENT ON COLUMN users.store_name IS 'Store or brand name for merchants';
COMMENT ON COLUMN users.business_type IS 'Business type: individual or company (merchants only)';
COMMENT ON COLUMN users.trade_license IS 'Trade license number or certificate (merchants only)';
COMMENT ON COLUMN users.vat_number IS 'VAT or tax number (merchants only)';
COMMENT ON COLUMN users.bank_account_details IS 'Bank account information for payments (merchants only)';
COMMENT ON COLUMN users.created_at IS 'Timestamp when user was created';
COMMENT ON COLUMN users.updated_at IS 'Timestamp when user was last updated';

-- Create a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Add constraints for data integrity
ALTER TABLE users 
ADD CONSTRAINT check_business_fields_for_merchants 
CHECK (
    (user_type = 'merchant' AND business_type IS NOT NULL) OR 
    (user_type = 'customer' AND business_type IS NULL)
);

ALTER TABLE users 
ADD CONSTRAINT check_store_name_for_merchants 
CHECK (
    (user_type = 'merchant' AND store_name IS NOT NULL) OR 
    (user_type = 'customer' AND store_name IS NULL)
);

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Create policy to allow users to read their own data
CREATE POLICY "Users can view own data" ON users
    FOR SELECT USING (auth.uid() = id);

-- Create policy to allow users to update their own data
CREATE POLICY "Users can update own data" ON users
    FOR UPDATE USING (auth.uid() = id);

-- Create policy to allow users to insert their own data
CREATE POLICY "Users can insert own data" ON users
    FOR INSERT WITH CHECK (auth.uid() = id);

-- Example queries for testing:

-- Insert a customer with enhanced fields
-- INSERT INTO users (id, email, name, phone, address, city, country, is_client, user_type) 
-- VALUES (auth.uid(), 'customer@example.com', 'John Doe', '+1234567890', '123 Main St', 'New York', 'USA', true, 'customer');

-- Insert a merchant with all fields
-- INSERT INTO users (id, email, name, phone, address, city, country, store_name, business_type, trade_license, vat_number, bank_account_details, is_client, user_type) 
-- VALUES (auth.uid(), 'merchant@example.com', 'Jane Smith', '+1234567890', '456 Business Ave', 'Los Angeles', 'USA', 'Smith Enterprises', 'company', 'TL123456', 'VAT789012', 'Bank: ABC Bank, Account: 123456789', false, 'merchant');

-- Query to get all customers
-- SELECT * FROM users WHERE user_type = 'customer';

-- Query to get all merchants
-- SELECT * FROM users WHERE user_type = 'merchant';

-- Query to get merchants by business type
-- SELECT * FROM users WHERE user_type = 'merchant' AND business_type = 'company';
