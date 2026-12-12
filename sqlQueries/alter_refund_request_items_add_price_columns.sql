-- Migration script to add admin_refund_amount and merchant_refund_amount columns
-- to refund_request_items table

-- Step 1: Add columns as nullable first (to handle existing data)
ALTER TABLE refund_request_items
ADD COLUMN IF NOT EXISTS admin_refund_amount DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS merchant_refund_amount DECIMAL(10,2);

-- Step 2: Update existing rows to populate the new columns
-- For existing rows, use refund_amount as the value for both columns
-- (assuming existing refund_amount represents customer/admin price)
UPDATE refund_request_items
SET 
  admin_refund_amount = refund_amount,
  merchant_refund_amount = refund_amount
WHERE admin_refund_amount IS NULL OR merchant_refund_amount IS NULL;

-- Step 3: Make columns NOT NULL after populating existing data
ALTER TABLE refund_request_items
ALTER COLUMN admin_refund_amount SET NOT NULL,
ALTER COLUMN merchant_refund_amount SET NOT NULL;

-- Add comments for documentation
COMMENT ON COLUMN refund_request_items.admin_refund_amount IS 'Refund amount at customer/admin price (what customer paid). This is what customers see and are refunded.';
COMMENT ON COLUMN refund_request_items.merchant_refund_amount IS 'Refund amount at merchant price (what merchant receives back). This is what merchants see.';
