CREATE TABLE IF NOT EXISTS urgent_delivery (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    image TEXT,
    -- Wide promo for the Urgent Delivery listing screen (separate from home card image)
    banner TEXT,
    -- Price is stored in INR
    price DECIMAL(10,2) NOT NULL CHECK (price >= 0),
    -- Canonical delivery duration in minutes (e.g. 20, 60, 180, 1440)
    delivery_time_minutes INTEGER,
    -- Human-friendly label for delivery time (e.g. '20 minutes', '3 hours', '1 day', or custom)
    delivery_time_label TEXT,
    pincodes VARCHAR[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT valid_time_range CHECK (end_time > start_time)
);

-- Create urgent_delivery_products table (for individually selected products)
CREATE TABLE IF NOT EXISTS urgent_delivery_products (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    urgent_delivery_id UUID NOT NULL REFERENCES urgent_delivery(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_urgent_delivery_product UNIQUE(urgent_delivery_id, product_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_urgent_delivery_start_time ON urgent_delivery(start_time);
CREATE INDEX IF NOT EXISTS idx_urgent_delivery_end_time ON urgent_delivery(end_time);
CREATE INDEX IF NOT EXISTS idx_urgent_delivery_is_active ON urgent_delivery(is_active);
CREATE INDEX IF NOT EXISTS idx_urgent_delivery_created_at ON urgent_delivery(created_at);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_products_delivery_id ON urgent_delivery_products(urgent_delivery_id);
CREATE INDEX IF NOT EXISTS idx_urgent_delivery_products_product_id ON urgent_delivery_products(product_id);

-- Create a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_urgent_delivery_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_urgent_delivery_updated_at ON urgent_delivery;
CREATE TRIGGER update_urgent_delivery_updated_at
    BEFORE UPDATE ON urgent_delivery
    FOR EACH ROW
    EXECUTE FUNCTION update_urgent_delivery_updated_at_column();

-- Migration helpers (safe to run multiple times)
ALTER TABLE urgent_delivery
    ADD COLUMN IF NOT EXISTS delivery_time_minutes INTEGER;

ALTER TABLE urgent_delivery
    ADD COLUMN IF NOT EXISTS delivery_time_label TEXT;

ALTER TABLE urgent_delivery
    ADD COLUMN IF NOT EXISTS banner TEXT;

COMMENT ON COLUMN urgent_delivery.price IS 'Urgent delivery price in INR';
COMMENT ON COLUMN urgent_delivery.delivery_time_minutes IS 'Canonical delivery duration in minutes';
COMMENT ON COLUMN urgent_delivery.delivery_time_label IS 'Human-friendly delivery time label (e.g. 20 minutes, 3 hours, 1 day, or custom)';
COMMENT ON COLUMN urgent_delivery.banner IS 'Wide promo image shown at the top of the Urgent Delivery listing screen';

-- Enable Row Level Security (RLS) for urgent_delivery
ALTER TABLE urgent_delivery ENABLE ROW LEVEL SECURITY;

-- Create policies for urgent_delivery
DROP POLICY IF EXISTS "Urgent delivery is viewable by everyone" ON urgent_delivery;
CREATE POLICY "Urgent delivery is viewable by everyone" ON urgent_delivery
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Urgent delivery can be created by authenticated users" ON urgent_delivery;
CREATE POLICY "Urgent delivery can be created by authenticated users" ON urgent_delivery
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Urgent delivery can be updated by authenticated users" ON urgent_delivery;
CREATE POLICY "Urgent delivery can be updated by authenticated users" ON urgent_delivery
    FOR UPDATE USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Urgent delivery can be deleted by authenticated users" ON urgent_delivery;
CREATE POLICY "Urgent delivery can be deleted by authenticated users" ON urgent_delivery
    FOR DELETE USING (auth.role() = 'authenticated');

-- Enable Row Level Security (RLS) for urgent_delivery_products
ALTER TABLE urgent_delivery_products ENABLE ROW LEVEL SECURITY;

-- Create policies for urgent_delivery_products
DROP POLICY IF EXISTS "Urgent delivery products are viewable by everyone" ON urgent_delivery_products;
CREATE POLICY "Urgent delivery products are viewable by everyone" ON urgent_delivery_products
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Urgent delivery products can be created by authenticated users" ON urgent_delivery_products;
CREATE POLICY "Urgent delivery products can be created by authenticated users" ON urgent_delivery_products
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Urgent delivery products can be deleted by authenticated users" ON urgent_delivery_products;
CREATE POLICY "Urgent delivery products can be deleted by authenticated users" ON urgent_delivery_products
    FOR DELETE USING (auth.role() = 'authenticated');
