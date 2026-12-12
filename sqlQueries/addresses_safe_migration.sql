-- Safe migration script for addresses table
-- This script checks for existing objects before creating them

-- Step 1: Create user_addresses table only if it doesn't exist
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

-- Step 2: Create indexes only if they don't exist
CREATE INDEX IF NOT EXISTS idx_user_addresses_user_id ON user_addresses(user_id);
CREATE INDEX IF NOT EXISTS idx_user_addresses_default ON user_addresses(user_id, is_default);
CREATE INDEX IF NOT EXISTS idx_user_addresses_city ON user_addresses(city);
CREATE INDEX IF NOT EXISTS idx_user_addresses_country ON user_addresses(country);

-- Step 3: Enable RLS only if not already enabled
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_tables 
        WHERE tablename = 'user_addresses' 
        AND schemaname = 'public'
    ) THEN
        ALTER TABLE user_addresses ENABLE ROW LEVEL SECURITY;
    END IF;
END $$;

-- Step 4: Create RLS policies only if they don't exist
DO $$
BEGIN
    -- Check if policy exists before creating
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'user_addresses' 
        AND policyname = 'Users can view their own addresses'
    ) THEN
        CREATE POLICY "Users can view their own addresses" ON user_addresses
            FOR SELECT USING (auth.uid() = user_id);
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'user_addresses' 
        AND policyname = 'Users can insert their own addresses'
    ) THEN
        CREATE POLICY "Users can insert their own addresses" ON user_addresses
            FOR INSERT WITH CHECK (auth.uid() = user_id);
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'user_addresses' 
        AND policyname = 'Users can update their own addresses'
    ) THEN
        CREATE POLICY "Users can update their own addresses" ON user_addresses
            FOR UPDATE USING (auth.uid() = user_id);
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'user_addresses' 
        AND policyname = 'Users can delete their own addresses'
    ) THEN
        CREATE POLICY "Users can delete their own addresses" ON user_addresses
            FOR DELETE USING (auth.uid() = user_id);
    END IF;
END $$;

-- Step 5: Create or replace functions
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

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

-- Step 6: Create triggers only if they don't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'trigger_update_user_addresses_updated_at'
    ) THEN
        CREATE TRIGGER trigger_update_user_addresses_updated_at
            BEFORE UPDATE ON user_addresses
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'trigger_ensure_single_default_address'
    ) THEN
        CREATE TRIGGER trigger_ensure_single_default_address
            BEFORE INSERT OR UPDATE ON user_addresses
            FOR EACH ROW
            EXECUTE FUNCTION ensure_single_default_address();
    END IF;
END $$;

-- Step 7: Add comments (these will be updated if they already exist)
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
