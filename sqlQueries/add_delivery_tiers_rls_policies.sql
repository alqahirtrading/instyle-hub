-- Migration: Add RLS policies for center_point and delivery_price_tiers tables
-- This allows authenticated users to read center point and delivery price tiers
-- Required for the mobile app to calculate delivery fees

-- Step 1: Enable RLS on center_point table if not already enabled
ALTER TABLE center_point ENABLE ROW LEVEL SECURITY;

-- Step 2: Create policy to allow authenticated users to read center_point
-- Drop existing policy if it exists
DROP POLICY IF EXISTS "Users can read center_point" ON center_point;

-- Create new policy
CREATE POLICY "Users can read center_point" 
ON center_point
FOR SELECT 
USING (auth.uid() IS NOT NULL);

-- Step 3: Enable RLS on delivery_price_tiers table if not already enabled
ALTER TABLE delivery_price_tiers ENABLE ROW LEVEL SECURITY;

-- Step 4: Create policy to allow authenticated users to read delivery_price_tiers
-- Drop existing policy if it exists
DROP POLICY IF EXISTS "Users can read delivery_price_tiers" ON delivery_price_tiers;

-- Create new policy
CREATE POLICY "Users can read delivery_price_tiers" 
ON delivery_price_tiers
FOR SELECT 
USING (auth.uid() IS NOT NULL);

-- Step 5: Verify the policies were created
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE tablename IN ('center_point', 'delivery_price_tiers')
ORDER BY tablename, policyname;

