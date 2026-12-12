-- Function to generate unique invoice number
-- NOTE: This function has been updated in update_invoice_number_format.sql
-- New Format: INS-001, INS-002, etc. (sequential format)
-- Old Format: INV-YYYYMMDD-XXXXX (date-based format - deprecated)
CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TEXT AS $$
DECLARE
    date_prefix TEXT;
    sequence_num INTEGER;
    invoice_num TEXT;
BEGIN
    -- Generate date prefix (YYYYMMDD)
    date_prefix := TO_CHAR(NOW(), 'YYYYMMDD');
    
    -- Get next sequence number for today
    SELECT COALESCE(MAX(CAST(SUBSTRING(invoice_number FROM 13) AS INTEGER)), 0) + 1
    INTO sequence_num
    FROM invoices
    WHERE invoice_number LIKE 'INV-' || date_prefix || '-%';
    
    -- Format: INV-YYYYMMDD-XXXXX (5 digits)
    invoice_num := 'INV-' || date_prefix || '-' || LPAD(sequence_num::TEXT, 5, '0');
    
    RETURN invoice_num;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate invoice amount from order items
-- Sums only total_price from order_items (product_price * quantity)
-- Excludes delivery fees, discounts, etc.
CREATE OR REPLACE FUNCTION calculate_invoice_amount(p_order_id UUID)
RETURNS DECIMAL(10,2) AS $$
DECLARE
    v_invoice_amount DECIMAL(10,2);
BEGIN
    SELECT COALESCE(SUM(total_price), 0)
    INTO v_invoice_amount
    FROM order_items
    WHERE order_id = p_order_id;
    
    RETURN v_invoice_amount;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate invoice amount for a specific merchant from order items
-- Sums only total_price from order_items where the product belongs to the merchant
-- Excludes delivery fees, discounts, etc.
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

-- Function to generate invoice when order is completed
-- Note: This function is made SECURITY DEFINER in fix_invoices_rls_policies.sql
-- to bypass RLS when inserting invoices
-- Updated to support multiple merchants: creates one invoice per merchant in merchant_ids array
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
