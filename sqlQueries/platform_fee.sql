CREATE TABLE IF NOT EXISTS platform_fee (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    fee_type VARCHAR(20) NOT NULL CHECK (fee_type IN ('percentage', 'fixed')),
    fee_amount DECIMAL(10,2) NOT NULL CHECK (fee_amount >= 0),
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    minimum_order_amount DECIMAL(10,2) DEFAULT 0 CHECK (minimum_order_amount >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT valid_percentage_fee CHECK (
        (fee_type = 'percentage' AND fee_amount <= 100) OR 
        (fee_type = 'fixed')
    )
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_platform_fee_is_active ON platform_fee(is_active);
CREATE INDEX IF NOT EXISTS idx_platform_fee_created_at ON platform_fee(created_at);
CREATE INDEX IF NOT EXISTS idx_platform_fee_fee_type ON platform_fee(fee_type);

-- Create a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_platform_fee_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_platform_fee_updated_at 
    BEFORE UPDATE ON platform_fee 
    FOR EACH ROW 
    EXECUTE FUNCTION update_platform_fee_updated_at_column();

COMMENT ON COLUMN platform_fee.fee_type IS 'Type of fee: percentage or fixed amount';
COMMENT ON COLUMN platform_fee.fee_amount IS 'Fee amount (percentage 0-100 or fixed amount in INR)';
COMMENT ON COLUMN platform_fee.description IS 'Description of the platform fee';
COMMENT ON COLUMN platform_fee.minimum_order_amount IS 'Minimum order amount in INR to apply the fee';

-- Enable Row Level Security (RLS) for platform_fee
ALTER TABLE platform_fee ENABLE ROW LEVEL SECURITY;

-- Create policies for platform_fee
CREATE POLICY "Platform fee is viewable by everyone" ON platform_fee
    FOR SELECT USING (true);

CREATE POLICY "Platform fee can be created by authenticated users" ON platform_fee
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Platform fee can be updated by authenticated users" ON platform_fee
    FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Platform fee can be deleted by authenticated users" ON platform_fee
    FOR DELETE USING (auth.role() = 'authenticated');
