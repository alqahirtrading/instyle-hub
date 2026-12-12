-- Create users table
CREATE TABLE IF NOT EXISTS users (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    name VARCHAR(255) NOT NULL,
    is_client BOOLEAN DEFAULT true,
    user_type VARCHAR(20) DEFAULT 'customer' CHECK (user_type IN ('customer', 'merchant')),
    saved_product_ids JSONB DEFAULT '[]'::jsonb, -- Array of saved product IDs
    date_of_birth DATE, -- Date of birth for customers
    
    -- Location fields (for both customers and merchants)
    city VARCHAR(100), -- City for delivery address (customers) or business location (merchants)
    country VARCHAR(100), -- Country for delivery address (customers) or business location (merchants)
    pincode VARCHAR(20), -- Postal/ZIP code
    
    -- Merchant-specific fields
    store_name VARCHAR(255), -- Store or brand name for merchants
    business_type VARCHAR(20) CHECK (business_type IN ('individual', 'company')), -- Business type: individual or company (merchants only)
    trade_license VARCHAR(255), -- Trade license number or certificate (merchants only)
    vat_number VARCHAR(100), -- VAT or tax number (merchants only)
    business_latitude DECIMAL(10, 8), -- Business location latitude for merchants
    business_longitude DECIMAL(11, 8), -- Business location longitude for merchants
    
    -- Push notification fields
    fcm_token TEXT, -- Device push token (APNs token on iOS, FCM on Android)
    fcm_token_updated_at TIMESTAMP WITH TIME ZONE, -- When push token was last refreshed
    onesignal_player_id TEXT, -- OneSignal player (subscription) ID for this user
    onesignal_player_id_updated_at TIMESTAMP WITH TIME ZONE, -- Last time OneSignal ID updated
    
    -- Bank account details for merchants
    bank_account_number VARCHAR(50), -- Bank account number
    bank_account_name VARCHAR(255), -- Name of the account holder (merchant name)
    bank_name VARCHAR(255), -- Name of the bank where the merchant has their account
    bank_address TEXT, -- Full address of the bank
    bank_ifsc_code VARCHAR(50), -- IFSC code for the bank account
    
    -- Biometric authentication fields
    biometric_enabled BOOLEAN DEFAULT false, -- Whether user has enabled biometric login
    biometric_setup_date TIMESTAMP WITH TIME ZONE, -- When biometric was set up
    last_biometric_login TIMESTAMP WITH TIME ZONE, -- Last successful biometric login
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Ensure phone number uniqueness (allows multiple NULLs, prevents duplicate phone numbers)
-- Run resolve_duplicate_phones.sql first if duplicates exist
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_unique ON users(phone) WHERE phone IS NOT NULL;

-- Create index on user_type for filtering
CREATE INDEX IF NOT EXISTS idx_users_user_type ON users(user_type);

-- Create indexes for location fields
CREATE INDEX IF NOT EXISTS idx_users_city ON users(city);
CREATE INDEX IF NOT EXISTS idx_users_country ON users(country);

-- Create indexes for merchant-specific fields
CREATE INDEX IF NOT EXISTS idx_users_store_name ON users(store_name);
CREATE INDEX IF NOT EXISTS idx_users_business_type ON users(business_type);

-- Create index on business coordinates for location-based queries
CREATE INDEX IF NOT EXISTS idx_users_business_location ON users(business_latitude, business_longitude) WHERE user_type = 'merchant';

-- Create index on bank account fields for merchants
CREATE INDEX IF NOT EXISTS idx_users_bank_account ON users(bank_account_number, bank_name) WHERE user_type = 'merchant';
-- Create index on OneSignal player id for quick lookup
CREATE INDEX IF NOT EXISTS idx_users_onesignal_player_id ON users(onesignal_player_id) WHERE onesignal_player_id IS NOT NULL;

-- Create a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Drop trigger if it exists before creating it
DROP TRIGGER IF EXISTS update_users_updated_at ON users;

CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Backfill safety: add columns if table already exists without them
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS fcm_token TEXT,
    ADD COLUMN IF NOT EXISTS fcm_token_updated_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS onesignal_player_id TEXT,
    ADD COLUMN IF NOT EXISTS onesignal_player_id_updated_at TIMESTAMP WITH TIME ZONE,
    -- Location fields
    ADD COLUMN IF NOT EXISTS city VARCHAR(100),
    ADD COLUMN IF NOT EXISTS country VARCHAR(100),
    ADD COLUMN IF NOT EXISTS pincode VARCHAR(20),
    -- Merchant-specific fields
    ADD COLUMN IF NOT EXISTS store_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS business_type VARCHAR(20),
    ADD COLUMN IF NOT EXISTS trade_license VARCHAR(255),
    ADD COLUMN IF NOT EXISTS vat_number VARCHAR(100);

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist before creating them
DROP POLICY IF EXISTS "Users can view own data" ON users;
DROP POLICY IF EXISTS "Users can update own data" ON users;
DROP POLICY IF EXISTS "Users can insert own data" ON users;

-- Create policy to allow users to read their own data
CREATE POLICY "Users can view own data" ON users
    FOR SELECT USING (auth.uid() = id);

-- Create policy to allow users to update their own data
CREATE POLICY "Users can update own data" ON users
    FOR UPDATE USING (auth.uid() = id);

-- Create policy to allow users to insert their own data
CREATE POLICY "Users can insert own data" ON users
    FOR INSERT WITH CHECK (auth.uid() = id);
