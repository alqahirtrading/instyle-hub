-- Create minimum_order table for storing single minimum order value
CREATE TABLE IF NOT EXISTS minimum_order (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    value DECIMAL(10,2) NOT NULL CHECK (value >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_minimum_order_created_at ON minimum_order(created_at);

-- Create a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_minimum_order_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_minimum_order_updated_at 
    BEFORE UPDATE ON minimum_order 
    FOR EACH ROW 
    EXECUTE FUNCTION update_minimum_order_updated_at_column();

COMMENT ON COLUMN minimum_order.value IS 'Minimum order amount in INR';

-- Enable Row Level Security (RLS) for minimum_order
ALTER TABLE minimum_order ENABLE ROW LEVEL SECURITY;

-- Create policies for minimum_order
CREATE POLICY "Minimum order is viewable by everyone" ON minimum_order
    FOR SELECT USING (true);

CREATE POLICY "Minimum order can be created by authenticated users" ON minimum_order
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Minimum order can be updated by authenticated users" ON minimum_order
    FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Minimum order can be deleted by authenticated users" ON minimum_order
    FOR DELETE USING (auth.role() = 'authenticated');
