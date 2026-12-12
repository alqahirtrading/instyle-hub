-- Quick fix: Add public read access to center_point table
-- This allows anyone to read the center point data

-- Add a new policy that allows anyone to read center point
CREATE POLICY "Public can read center_point" ON center_point
    FOR SELECT USING (true);

-- Test the query
SELECT * FROM center_point ORDER BY created_at DESC LIMIT 1;
