-- Add payment_date column to orders table
-- This tracks when payment was received for an order

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS payment_date TIMESTAMP WITH TIME ZONE;

-- Add index on payment_date for better query performance
CREATE INDEX IF NOT EXISTS idx_orders_payment_date ON orders(payment_date);

-- Add comment to document the field
COMMENT ON COLUMN orders.payment_date IS 'Timestamp when payment was received. Set when order status changes to completed and payment_status is paid.';

-- Update existing orders where payment_status is 'paid' and status is 'completed'
-- Set payment_date to updated_at if available, otherwise created_at
UPDATE orders
SET payment_date = COALESCE(updated_at, created_at)
WHERE payment_status = 'paid' 
  AND status = 'completed'
  AND payment_date IS NULL;
