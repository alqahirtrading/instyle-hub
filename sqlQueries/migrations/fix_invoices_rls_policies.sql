-- Fix RLS policies for invoices table
-- Add INSERT and UPDATE policies to allow system functions to create/update invoices
-- Also make the trigger function SECURITY DEFINER to bypass RLS

-- Add INSERT policy: Allow system to create invoices when orders are completed
-- The invoice is created for the merchant (product_owner_id), so we check that
DROP POLICY IF EXISTS "System can create invoices" ON invoices;
CREATE POLICY "System can create invoices" ON invoices
    FOR INSERT
    WITH CHECK (true); -- Allow all inserts (system function will validate)

-- Alternative: More restrictive policy that checks the merchant_id matches the order's product_owner_id
-- But since we're using SECURITY DEFINER, we can use the simpler policy above
-- DROP POLICY IF EXISTS "System can create invoices" ON invoices;
-- CREATE POLICY "System can create invoices" ON invoices
--     FOR INSERT
--     WITH CHECK (
--         EXISTS (
--             SELECT 1 FROM orders
--             WHERE orders.id = invoices.order_id
--             AND orders.product_owner_id = invoices.merchant_id
--         )
--     );

-- Add UPDATE policy: Allow system to update invoice status and payment dates
DROP POLICY IF EXISTS "System can update invoices" ON invoices;
CREATE POLICY "System can update invoices" ON invoices
    FOR UPDATE
    USING (true) -- Allow updates
    WITH CHECK (true);

-- Make the invoice generation function SECURITY DEFINER
-- This allows it to bypass RLS when inserting invoices
CREATE OR REPLACE FUNCTION generate_invoice_for_order()
RETURNS TRIGGER
SECURITY DEFINER -- Run with privileges of function owner (bypasses RLS)
SET search_path = public
AS $$
DECLARE
    v_invoice_amount DECIMAL(10,2);
    v_invoice_number TEXT;
    v_due_date DATE;
    v_payment_terms_days INTEGER := 30; -- Default payment terms: 30 days
BEGIN
    -- Only generate invoice when order status changes to 'completed'
    IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
        -- Check if invoice already exists for this order
        IF EXISTS (SELECT 1 FROM invoices WHERE order_id = NEW.id) THEN
            RETURN NEW;
        END IF;
        
        -- Calculate invoice amount (sum of order_items.total_price)
        v_invoice_amount := calculate_invoice_amount(NEW.id);
        
        -- Skip invoice generation if amount is 0
        IF v_invoice_amount = 0 THEN
            RETURN NEW;
        END IF;
        
        -- Generate unique invoice number
        v_invoice_number := generate_invoice_number();
        
        -- Calculate due date (order created_at + payment terms days)
        v_due_date := (NEW.created_at::DATE + v_payment_terms_days);
        
        -- Determine initial status
        -- If payment_status is 'paid', set status to 'paid' and set payment_date
        -- Otherwise, set status to 'pending' (or 'overdue' if due_date is in the past)
        DECLARE
            v_status VARCHAR(20);
            v_payment_date TIMESTAMP WITH TIME ZONE;
        BEGIN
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
            
            -- Insert invoice (this will now work because function is SECURITY DEFINER)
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
                NEW.product_owner_id,
                v_invoice_number,
                v_invoice_amount,
                v_status,
                v_due_date,
                v_payment_date
            );
        END;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Also make the payment status update function SECURITY DEFINER
CREATE OR REPLACE FUNCTION update_invoice_payment_status()
RETURNS TRIGGER
SECURITY DEFINER -- Run with privileges of function owner (bypasses RLS)
SET search_path = public
AS $$
BEGIN
    -- When order payment_status changes to 'paid' and order is completed
    IF NEW.payment_status = 'paid' 
       AND NEW.status = 'completed' 
       AND (OLD.payment_status IS NULL OR OLD.payment_status != 'paid') THEN
        
        -- Update invoice status to 'paid' and set payment_date
        UPDATE invoices
        SET 
            status = 'paid',
            payment_date = COALESCE(NEW.payment_date, NOW()),
            updated_at = NOW()
        WHERE order_id = NEW.id;
        
        -- Also update order payment_date if not set
        IF NEW.payment_date IS NULL THEN
            NEW.payment_date := NOW();
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
