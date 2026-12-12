-- Trigger to automatically generate invoice when order status changes to 'completed'
DROP TRIGGER IF EXISTS trigger_generate_invoice_on_order_completion ON orders;
CREATE TRIGGER trigger_generate_invoice_on_order_completion
    AFTER UPDATE OF status ON orders
    FOR EACH ROW
    WHEN (NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed'))
    EXECUTE FUNCTION generate_invoice_for_order();

-- Function to update invoice status and payment_date when order payment_status changes
-- Note: This function is made SECURITY DEFINER in fix_invoices_rls_policies.sql
-- to bypass RLS when updating invoices
CREATE OR REPLACE FUNCTION update_invoice_payment_status()
RETURNS TRIGGER
SECURITY DEFINER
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

-- Trigger to update invoice payment status when order payment_status changes
DROP TRIGGER IF EXISTS trigger_update_invoice_payment_status ON orders;
CREATE TRIGGER trigger_update_invoice_payment_status
    AFTER UPDATE OF payment_status, status ON orders
    FOR EACH ROW
    WHEN (NEW.payment_status = 'paid' AND NEW.status = 'completed')
    EXECUTE FUNCTION update_invoice_payment_status();

-- Function to update invoice status to 'overdue' for pending invoices past due date
-- This can be run periodically (e.g., via cron job) or triggered
CREATE OR REPLACE FUNCTION update_overdue_invoices()
RETURNS INTEGER AS $$
DECLARE
    updated_count INTEGER;
BEGIN
    UPDATE invoices
    SET 
        status = 'overdue',
        updated_at = NOW()
    WHERE status = 'pending'
      AND due_date < CURRENT_DATE;
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    RETURN updated_count;
END;
$$ LANGUAGE plpgsql;
