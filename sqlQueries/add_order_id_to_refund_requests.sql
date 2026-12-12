-- Add order_id field to refund_requests table
-- This stores the merchant-prefixed order ID (e.g., "JO001", "AB1234") for easier reference

-- Step 1: Add order_id column to refund_requests table
ALTER TABLE refund_requests 
ADD COLUMN IF NOT EXISTS order_identifier VARCHAR(50);

-- Step 2: Create index on order_identifier for better query performance
CREATE INDEX IF NOT EXISTS idx_refund_requests_order_identifier ON refund_requests(order_identifier);

-- Step 3: Populate order_identifier for existing refund requests
UPDATE refund_requests
SET order_identifier = orders.order_id
FROM orders
WHERE refund_requests.order_id = orders.id
  AND refund_requests.order_identifier IS NULL;

-- Step 4: Add comment for documentation
COMMENT ON COLUMN refund_requests.order_identifier IS 'Merchant-prefixed order ID (e.g., "JO001", "AB1234") from the orders table for easier reference and display.';

-- Step 5: Create trigger function to automatically populate order_identifier when a refund request is created
CREATE OR REPLACE FUNCTION set_refund_request_order_identifier()
RETURNS TRIGGER AS $$
BEGIN
    -- Set order_identifier from the referenced order if not already set
    IF NEW.order_identifier IS NULL THEN
        SELECT orders.order_id INTO NEW.order_identifier
        FROM orders
        WHERE orders.id = NEW.order_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 6: Create trigger to auto-populate order_identifier
DROP TRIGGER IF EXISTS trigger_set_refund_request_order_identifier ON refund_requests;

CREATE TRIGGER trigger_set_refund_request_order_identifier
    BEFORE INSERT OR UPDATE ON refund_requests
    FOR EACH ROW
    WHEN (NEW.order_identifier IS NULL)
    EXECUTE FUNCTION set_refund_request_order_identifier();
