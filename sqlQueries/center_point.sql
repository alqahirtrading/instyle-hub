-- Create center_point table for storing the main location
CREATE TABLE IF NOT EXISTS center_point (
    id SERIAL PRIMARY KEY,
    address TEXT NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create RLS policies for center_point table
ALTER TABLE center_point ENABLE ROW LEVEL SECURITY;

-- Allow admins to read center point
CREATE POLICY "Admins can read center_point" ON center_point
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM admin 
            WHERE admin.uid = auth.uid()
        )
    );

-- Allow admins to insert center point
CREATE POLICY "Admins can insert center_point" ON center_point
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM admin 
            WHERE admin.uid = auth.uid()
        )
    );

-- Allow admins to update center point
CREATE POLICY "Admins can update center_point" ON center_point
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM admin 
            WHERE admin.uid = auth.uid()
        )
    );

-- Allow admins to delete center point
CREATE POLICY "Admins can delete center_point" ON center_point
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM admin 
            WHERE admin.uid = auth.uid()
        )
    );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_center_point_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_center_point_updated_at
    BEFORE UPDATE ON center_point
    FOR EACH ROW
    EXECUTE FUNCTION update_center_point_updated_at();
