-- Add RLS policies for merchants to view approved refund requests for their products
-- This allows merchants to see refund requests for orders where they are the product owner

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Merchants can view approved refund requests for their products" ON refund_requests;

-- Policy: Merchants can view approved refund requests for orders where they are the product owner
CREATE POLICY "Merchants can view approved refund requests for their products" ON refund_requests
    FOR SELECT
    USING (
        status = 'approved'
        AND EXISTS (
            SELECT 1 FROM orders
            WHERE orders.id = refund_requests.order_id
            AND orders.product_owner_id = auth.uid()
        )
    );

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Merchants can view refund request items for their products" ON refund_request_items;

-- Policy: Merchants can view refund request items for approved refund requests where they are the product owner
CREATE POLICY "Merchants can view refund request items for their products" ON refund_request_items
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM refund_requests
            INNER JOIN orders ON orders.id = refund_requests.order_id
            WHERE refund_requests.id = refund_request_items.refund_request_id
            AND refund_requests.status = 'approved'
            AND orders.product_owner_id = auth.uid()
        )
    );

-- Add comments for documentation
COMMENT ON POLICY "Merchants can view approved refund requests for their products" ON refund_requests IS 
'Allows merchants (product owners) to view approved refund requests for orders containing their products.';

COMMENT ON POLICY "Merchants can view refund request items for their products" ON refund_request_items IS 
'Allows merchants (product owners) to view refund request items for approved refund requests where they are the product owner.';
