-- Update center_point RLS policies to allow public read access
-- This allows anyone to read the center point data for delivery calculations

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Admins can read center_point" ON center_point;
DROP POLICY IF EXISTS "Admins can insert center_point" ON center_point;
DROP POLICY IF EXISTS "Admins can update center_point" ON center_point;
DROP POLICY IF EXISTS "Admins can delete center_point" ON center_point;

-- Create new policies that allow public read access
-- Allow anyone to read center point (for delivery calculations)
CREATE POLICY "Anyone can read center_point" ON center_point
    FOR SELECT USING (true);

-- Keep admin-only policies for write operations
CREATE POLICY "Admins can insert center_point" ON center_point
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM admin 
            WHERE admin.uid = auth.uid()
        )
    );

CREATE POLICY "Admins can update center_point" ON center_point
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM admin 
            WHERE admin.uid = auth.uid()
        )
    );

CREATE POLICY "Admins can delete center_point" ON center_point
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM admin 
            WHERE admin.uid = auth.uid()
        )
    );

-- Verify the policies are working
-- This should return the center point data
SELECT * FROM center_point ORDER BY created_at DESC LIMIT 1;
