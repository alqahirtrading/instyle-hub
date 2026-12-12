-- Add UPDATE policy for product owners to update order status
CREATE POLICY "Product owners can update orders for their products" ON orders
    FOR UPDATE USING (auth.uid() = product_owner_id);

-- Verify the new policy was created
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
WHERE tablename = 'orders' AND cmd = 'UPDATE';
