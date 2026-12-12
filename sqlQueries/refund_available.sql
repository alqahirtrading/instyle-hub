-- Create refund_available table for storing single refund available flag
CREATE TABLE IF NOT EXISTS refund_available (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    value BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_refund_available_created_at ON refund_available(created_at);

-- Create a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_refund_available_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_refund_available_updated_at
    BEFORE UPDATE ON refund_available
    FOR EACH ROW
    EXECUTE FUNCTION update_refund_available_updated_at_column();

COMMENT ON COLUMN refund_available.value IS 'Whether refund is available (true/false)';

-- Enable Row Level Security (RLS) for refund_available
ALTER TABLE refund_available ENABLE ROW LEVEL SECURITY;

-- Create policies for refund_available
CREATE POLICY "Refund available is viewable by everyone" ON refund_available
    FOR SELECT USING (true);

CREATE POLICY "Refund available can be created by authenticated users" ON refund_available
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Refund available can be updated by authenticated users" ON refund_available
    FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Refund available can be deleted by authenticated users" ON refund_available
    FOR DELETE USING (auth.role() = 'authenticated');
