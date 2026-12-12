-- Create normal_delivery_time table for storing single normal delivery time value
CREATE TABLE IF NOT EXISTS normal_delivery_time (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    value TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_normal_delivery_time_created_at ON normal_delivery_time(created_at);

-- Create a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_normal_delivery_time_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_normal_delivery_time_updated_at 
    BEFORE UPDATE ON normal_delivery_time 
    FOR EACH ROW 
    EXECUTE FUNCTION update_normal_delivery_time_updated_at_column();

COMMENT ON COLUMN normal_delivery_time.value IS 'Normal delivery time description (e.g., "2-3 days", "Within 24 hours")';

-- Enable Row Level Security (RLS) for normal_delivery_time
ALTER TABLE normal_delivery_time ENABLE ROW LEVEL SECURITY;

-- Create policies for normal_delivery_time
CREATE POLICY "Normal delivery time is viewable by everyone" ON normal_delivery_time
    FOR SELECT USING (true);

CREATE POLICY "Normal delivery time can be created by authenticated users" ON normal_delivery_time
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Normal delivery time can be updated by authenticated users" ON normal_delivery_time
    FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Normal delivery time can be deleted by authenticated users" ON normal_delivery_time
    FOR DELETE USING (auth.role() = 'authenticated');
