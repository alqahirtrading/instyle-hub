-- Add Razorpay fields to orders table for payment tracking
-- This migration adds fields to store Razorpay transaction details

-- Add Razorpay columns to orders table
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS razorpay_order_id VARCHAR(100),
ADD COLUMN IF NOT EXISTS razorpay_payment_id VARCHAR(100),
ADD COLUMN IF NOT EXISTS razorpay_signature VARCHAR(255);

-- Add index on razorpay_payment_id for quick lookups
CREATE INDEX IF NOT EXISTS idx_orders_razorpay_payment_id ON orders(razorpay_payment_id);

-- Add index on razorpay_order_id for quick lookups
CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order_id ON orders(razorpay_order_id);

-- Add comments to document the new fields
COMMENT ON COLUMN orders.razorpay_order_id IS 'Razorpay order ID generated when creating order on Razorpay';
COMMENT ON COLUMN orders.razorpay_payment_id IS 'Razorpay payment ID returned after successful payment';
COMMENT ON COLUMN orders.razorpay_signature IS 'Razorpay payment signature for verification';

-- Update the payment_status constraint to include more states if needed
-- Note: The existing constraint should already handle 'pending', 'paid', 'failed'
-- But we can add 'refunded' if needed for future use
-- ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_payment_status_check;
-- ALTER TABLE orders ADD CONSTRAINT orders_payment_status_check 
-- CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded'));

-- Verify the changes
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'orders' 
AND column_name LIKE 'razorpay_%'
ORDER BY ordinal_position;
