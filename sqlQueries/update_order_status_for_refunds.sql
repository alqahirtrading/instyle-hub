-- Update orders table to add completed_at field and refund statuses

-- Step 1: Add completed_at column to track when order was completed
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE;

-- Step 2: Update existing completed orders to set completed_at
-- Use updated_at if available, otherwise created_at
UPDATE orders
SET completed_at = COALESCE(updated_at, created_at)
WHERE status = 'completed'
  AND completed_at IS NULL;

-- Step 3: Create trigger to automatically set completed_at when status changes to 'completed'
CREATE OR REPLACE FUNCTION set_order_completed_at()
RETURNS TRIGGER AS $$
BEGIN
    -- If status is changing to 'completed' and completed_at is not set
    IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
        NEW.completed_at := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS trigger_set_order_completed_at ON orders;
CREATE TRIGGER trigger_set_order_completed_at
    BEFORE UPDATE OF status ON orders
    FOR EACH ROW
    EXECUTE FUNCTION set_order_completed_at();

-- Step 4: Update status constraint to include refund statuses
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN (
    'pending', 
    'ongoing', 
    'assigning_delivery',
    'packing', 
    'picked', 
    'in_transit', 
    'completed', 
    'cancelled',
    'refund_in_progress',
    'refund_approved',
    'refund_rejected'
));

-- Step 5: Add index on completed_at for better query performance
CREATE INDEX IF NOT EXISTS idx_orders_completed_at ON orders(completed_at);

-- Step 6: Add comment for documentation
COMMENT ON COLUMN orders.completed_at IS 'Timestamp when order status was changed to completed. Used for calculating 7-day refund eligibility window.';
