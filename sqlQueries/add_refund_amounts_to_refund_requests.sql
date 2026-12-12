-- Migration script to add admin_refund_amount and merchant_refund_amount columns
-- to refund_requests table

-- Step 1: Add columns as nullable first (to handle existing data)
ALTER TABLE refund_requests
ADD COLUMN IF NOT EXISTS admin_refund_amount DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS merchant_refund_amount DECIMAL(10,2);

-- Step 2: Update existing rows to populate the new columns
-- Calculate totals from refund_request_items
UPDATE refund_requests rr
SET 
  admin_refund_amount = COALESCE((
    SELECT SUM(admin_refund_amount)
    FROM refund_request_items rri
    WHERE rri.refund_request_id = rr.id
  ), refund_amount),
  merchant_refund_amount = COALESCE((
    SELECT SUM(merchant_refund_amount)
    FROM refund_request_items rri
    WHERE rri.refund_request_id = rr.id
  ), refund_amount)
WHERE admin_refund_amount IS NULL OR merchant_refund_amount IS NULL;

-- Step 3: Make columns NOT NULL after populating existing data
ALTER TABLE refund_requests
ALTER COLUMN admin_refund_amount SET NOT NULL,
ALTER COLUMN merchant_refund_amount SET NOT NULL;

-- Add trigger function to automatically populate admin_refund_amount and merchant_refund_amount
-- in refund_requests table based on sum of refund_request_items
CREATE OR REPLACE FUNCTION update_refund_request_totals()
RETURNS TRIGGER AS $$
DECLARE
    total_admin_amount DECIMAL(10,2);
    total_merchant_amount DECIMAL(10,2);
BEGIN
    -- Calculate totals from refund_request_items
    SELECT 
        COALESCE(SUM(admin_refund_amount), 0),
        COALESCE(SUM(merchant_refund_amount), 0)
    INTO 
        total_admin_amount,
        total_merchant_amount
    FROM refund_request_items
    WHERE refund_request_id = COALESCE(NEW.refund_request_id, OLD.refund_request_id);
    
    -- Update the refund_requests table
    UPDATE refund_requests
    SET 
        admin_refund_amount = total_admin_amount,
        merchant_refund_amount = total_merchant_amount,
        refund_amount = COALESCE(refund_amount, total_admin_amount) -- Keep refund_amount if set, otherwise use admin_refund_amount
    WHERE id = COALESCE(NEW.refund_request_id, OLD.refund_request_id);
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update refund_requests totals when refund_request_items change
DROP TRIGGER IF EXISTS trigger_update_refund_request_totals ON refund_request_items;

CREATE TRIGGER trigger_update_refund_request_totals
    AFTER INSERT OR UPDATE OR DELETE ON refund_request_items
    FOR EACH ROW
    EXECUTE FUNCTION update_refund_request_totals();

-- Add comments for documentation
COMMENT ON COLUMN refund_requests.admin_refund_amount IS 'Total refund amount at customer/admin price (what customer paid). This is what customers see and are refunded.';
COMMENT ON COLUMN refund_requests.merchant_refund_amount IS 'Total refund amount at merchant price (what merchant receives back). This is what merchants see.';
