-- Add RLS policy for product owners to view order items for their orders
-- This allows merchants to see order items for orders where they are in the merchant_ids array or are the product owner

DROP POLICY IF EXISTS "Product owners can view order items for their orders" ON order_items;
CREATE POLICY "Product owners can view order items for their orders" ON order_items
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM orders 
            WHERE orders.id = order_items.order_id 
            AND (
                auth.uid() = ANY(orders.merchant_ids) OR 
                orders.product_owner_id = auth.uid() -- Backward compatibility
            )
        )
    );
