-- Fix RLS policy for order_items to support merchant_ids array
-- This allows merchants in the merchant_ids array to view order items
-- Run this file in Supabase SQL Editor if you've already run migrate_add_merchant_ids_complete.sql
-- but are still experiencing issues with merchants not seeing order items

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

COMMENT ON POLICY "Product owners can view order items for their orders" ON order_items IS 
'Allows merchants (product owners) to view order items for orders where they are in the merchant_ids array or are the product_owner_id.';
