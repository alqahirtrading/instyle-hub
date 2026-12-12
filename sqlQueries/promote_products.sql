-- Create promote_products table
CREATE TABLE IF NOT EXISTS promote_products (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT valid_time_range CHECK (end_time > start_time)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_promote_products_product_id ON promote_products(product_id);
CREATE INDEX IF NOT EXISTS idx_promote_products_start_time ON promote_products(start_time);
CREATE INDEX IF NOT EXISTS idx_promote_products_end_time ON promote_products(end_time);
CREATE INDEX IF NOT EXISTS idx_promote_products_is_active ON promote_products(is_active);

-- Create a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_promote_products_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_promote_products_updated_at 
    BEFORE UPDATE ON promote_products 
    FOR EACH ROW 
    EXECUTE FUNCTION update_promote_products_updated_at_column();

-- Enable Row Level Security (RLS) for promote_products
ALTER TABLE promote_products ENABLE ROW LEVEL SECURITY;

-- Create policies for promote_products
CREATE POLICY "Promote products are viewable by everyone" ON promote_products
    FOR SELECT USING (true);

CREATE POLICY "Promote products can be created by authenticated users" ON promote_products
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Promote products can be updated by authenticated users" ON promote_products
    FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Promote products can be deleted by authenticated users" ON promote_products
    FOR DELETE USING (auth.role() = 'authenticated');

-- Insert some sample promote products
INSERT INTO promote_products (product_id, start_time, end_time, is_active) 
SELECT 
    p.id,
    NOW(),
    NOW() + INTERVAL '7 days',
    true
FROM products p 
LIMIT 3
ON CONFLICT DO NOTHING;
