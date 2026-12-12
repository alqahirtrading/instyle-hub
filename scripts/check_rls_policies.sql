-- Check current RLS policies for orders table
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'orders';

-- Check if RLS is enabled
SELECT 
    schemaname,
    tablename,
    rowsecurity
FROM pg_tables 
WHERE tablename = 'orders';

-- Create UPDATE policy if it doesn't exist
DO $$
BEGIN
    -- Check if UPDATE policy exists
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'orders' 
        AND cmd = 'UPDATE'
    ) THEN
        -- Create UPDATE policy for product owners
        EXECUTE 'CREATE POLICY "Product owners can update their orders" ON orders
            FOR UPDATE USING (auth.uid() = product_owner_id)';
        
        RAISE NOTICE 'Created UPDATE policy for orders table';
    ELSE
        RAISE NOTICE 'UPDATE policy already exists';
    END IF;
END $$;

-- Show all policies after potential creation
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'orders';
