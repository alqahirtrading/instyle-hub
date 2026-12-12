-- Create banners table
CREATE TABLE IF NOT EXISTS banners (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    image TEXT,
    start_date TIMESTAMP WITH TIME ZONE NOT NULL,
    end_date TIMESTAMP WITH TIME ZONE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT valid_date_range CHECK (end_date > start_date)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_banners_start_date ON banners(start_date);
CREATE INDEX IF NOT EXISTS idx_banners_end_date ON banners(end_date);
CREATE INDEX IF NOT EXISTS idx_banners_is_active ON banners(is_active);

-- Create a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_banners_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_banners_updated_at 
    BEFORE UPDATE ON banners 
    FOR EACH ROW 
    EXECUTE FUNCTION update_banners_updated_at_column();

-- Enable Row Level Security (RLS) for banners
ALTER TABLE banners ENABLE ROW LEVEL SECURITY;

-- Create policies for banners
CREATE POLICY "Banners are viewable by everyone" ON banners
    FOR SELECT USING (true);

CREATE POLICY "Banners can be created by authenticated users" ON banners
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Banners can be updated by authenticated users" ON banners
    FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Banners can be deleted by authenticated users" ON banners
    FOR DELETE USING (auth.role() = 'authenticated');

-- Insert some sample banners
INSERT INTO banners (image, start_date, end_date, is_active) VALUES 
('https://example.com/banner1.jpg', NOW(), NOW() + INTERVAL '30 days', true),
('https://example.com/banner2.jpg', NOW() + INTERVAL '1 day', NOW() + INTERVAL '60 days', true)
ON CONFLICT DO NOTHING;
