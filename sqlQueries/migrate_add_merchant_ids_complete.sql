-- Complete Migration: Add merchant_ids array support to orders table
-- This migration adds support for multiple merchants per order
-- Run this file in Supabase SQL Editor

-- ============================================================================
-- STEP 1: Add merchant_ids column to orders table
-- ============================================================================
ALTER TABLE orders
ADD COLUMN IF NOT EXISTS merchant_ids UUID[] DEFAULT ARRAY[]::UUID[];

-- ============================================================================
-- STEP 2: Populate existing orders with merchant_ids from product_owner_id
-- ============================================================================
UPDATE orders
SET merchant_ids = ARRAY[product_owner_id]
WHERE merchant_ids IS NULL OR array_length(merchant_ids, 1) IS NULL;

-- ============================================================================
-- STEP 3: Create GIN index for efficient array containment queries
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_orders_merchant_ids ON orders USING GIN(merchant_ids);

-- ============================================================================
-- STEP 4: Update RLS policies to check merchant_ids array
-- ============================================================================

-- Drop existing policy
DROP POLICY IF EXISTS "Product owners can view orders for their products" ON orders;

-- Create updated policy that checks both merchant_ids array and product_owner_id (for backward compatibility)
CREATE POLICY "Product owners can view orders for their products" ON orders
    FOR SELECT USING (
        auth.uid() = ANY(merchant_ids) OR 
        auth.uid() = product_owner_id -- Backward compatibility for orders without merchant_ids
    );

-- Update order_status_history RLS policy
DROP POLICY IF EXISTS "Product owners can view order status history" ON order_status_history;

CREATE POLICY "Product owners can view order status history" ON order_status_history
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM orders 
            WHERE orders.id = order_status_history.order_id 
            AND (
                auth.uid() = ANY(orders.merchant_ids) OR 
                orders.product_owner_id = auth.uid() -- Backward compatibility
            )
        )
    );

-- ============================================================================
-- STEP 5: Update order_items RLS policy to check merchant_ids array
-- ============================================================================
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

-- ============================================================================
-- STEP 6: Add helper function to calculate invoice amount per merchant
-- ============================================================================
CREATE OR REPLACE FUNCTION calculate_invoice_amount_for_merchant(p_order_id UUID, p_merchant_id UUID)
RETURNS DECIMAL(10,2) AS $$
DECLARE
    v_invoice_amount DECIMAL(10,2);
BEGIN
    SELECT COALESCE(SUM(oi.total_price), 0)
    INTO v_invoice_amount
    FROM order_items oi
    INNER JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = p_order_id
    AND p.user_id = p_merchant_id;
    
    RETURN v_invoice_amount;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- STEP 7: Update invoice generation function to support multiple merchants
-- ============================================================================
CREATE OR REPLACE FUNCTION generate_invoice_for_order()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_invoice_amount DECIMAL(10,2);
    v_invoice_number TEXT;
    v_due_date DATE;
    v_payment_terms_days INTEGER := 30; -- Default payment terms: 30 days
    v_merchant_id UUID;
    v_merchant_ids UUID[];
    v_status VARCHAR(20);
    v_payment_date TIMESTAMP WITH TIME ZONE;
BEGIN
    -- Only generate invoice when order status changes to 'completed'
    IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
        -- Check if invoices already exist for this order
        IF EXISTS (SELECT 1 FROM invoices WHERE order_id = NEW.id) THEN
            RETURN NEW;
        END IF;
        
        -- Calculate due date (order created_at + payment terms days)
        v_due_date := (NEW.created_at::DATE + v_payment_terms_days);
        
        -- Determine initial status
        -- If payment_status is 'paid', set status to 'paid' and set payment_date
        -- Otherwise, set status to 'pending' (or 'overdue' if due_date is in the past)
        IF NEW.payment_status = 'paid' THEN
            v_status := 'paid';
            v_payment_date := COALESCE(NEW.payment_date, NOW());
        ELSIF v_due_date < CURRENT_DATE THEN
            v_status := 'overdue';
            v_payment_date := NULL;
        ELSE
            v_status := 'pending';
            v_payment_date := NULL;
        END IF;
        
        -- Get merchant IDs from merchant_ids array, or fallback to product_owner_id for backward compatibility
        IF NEW.merchant_ids IS NOT NULL AND array_length(NEW.merchant_ids, 1) > 0 THEN
            v_merchant_ids := NEW.merchant_ids;
        ELSE
            -- Fallback: use product_owner_id if merchant_ids is empty/null
            IF NEW.product_owner_id IS NOT NULL THEN
                v_merchant_ids := ARRAY[NEW.product_owner_id];
            ELSE
                -- No merchant ID found, skip invoice generation
                RETURN NEW;
            END IF;
        END IF;
        
        -- Create invoice for each merchant
        FOREACH v_merchant_id IN ARRAY v_merchant_ids
        LOOP
            -- Calculate invoice amount for this specific merchant (sum of their order items only)
            v_invoice_amount := calculate_invoice_amount_for_merchant(NEW.id, v_merchant_id);
            
            -- Skip invoice generation if amount is 0 (merchant has no items in this order)
            IF v_invoice_amount = 0 THEN
                CONTINUE;
            END IF;
            
            -- Generate unique invoice number
            v_invoice_number := generate_invoice_number();
            
            -- Insert invoice for this merchant
            INSERT INTO invoices (
                order_id,
                merchant_id,
                invoice_number,
                invoice_amount,
                status,
                due_date,
                payment_date
            ) VALUES (
                NEW.id,
                v_merchant_id,
                v_invoice_number,
                v_invoice_amount,
                v_status,
                v_due_date,
                v_payment_date
            );
        END LOOP;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- STEP 8: Add comment for documentation
-- ============================================================================
COMMENT ON COLUMN orders.merchant_ids IS 'Array of merchant IDs (all merchants with items in this order). Used for multi-merchant orders.';

-- ============================================================================
-- Migration Complete!
-- ============================================================================
-- This migration:
-- 1. Adds merchant_ids UUID[] column to orders table
-- 2. Populates existing orders with merchant_ids from product_owner_id
-- 3. Creates GIN index for efficient array queries
-- 4. Updates RLS policies to support merchant_ids array
-- 5. Adds helper function for per-merchant invoice calculation
-- 6. Updates invoice generation to create invoices for all merchants
-- 
-- After running this migration:
-- - New orders will automatically include merchant_ids array
-- - All merchants with items in an order will see it in their dashboards
-- - Each merchant will receive their own invoice when order is completed
-- ============================================================================
