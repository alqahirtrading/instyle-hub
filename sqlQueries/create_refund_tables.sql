-- Create refund_requests table
CREATE TABLE IF NOT EXISTS refund_requests (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE NOT NULL,
    order_identifier VARCHAR(50), -- Merchant-prefixed order ID (e.g., "JO001", "AB1234")
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    refund_amount DECIMAL(10,2) NOT NULL, -- Kept for backward compatibility (customer-facing admin price)
    admin_refund_amount DECIMAL(10,2) NOT NULL, -- Total refund amount at customer/admin price (what customer paid)
    merchant_refund_amount DECIMAL(10,2) NOT NULL, -- Total refund amount at merchant price (what merchant receives)
    reason TEXT NOT NULL,
    admin_notes TEXT,
    image_urls TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    -- Ensure one refund request per order
    UNIQUE(order_id)
);

-- Create refund_request_items table
CREATE TABLE IF NOT EXISTS refund_request_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    refund_request_id UUID REFERENCES refund_requests(id) ON DELETE CASCADE NOT NULL,
    order_item_id UUID REFERENCES order_items(id) ON DELETE CASCADE NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    refund_amount DECIMAL(10,2) NOT NULL, -- Kept for backward compatibility (customer-facing admin price)
    admin_refund_amount DECIMAL(10,2) NOT NULL, -- Refund amount at customer/admin price (what customer paid)
    merchant_refund_amount DECIMAL(10,2) NOT NULL, -- Refund amount at merchant price (what merchant receives)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_refund_requests_order_id ON refund_requests(order_id);
CREATE INDEX IF NOT EXISTS idx_refund_requests_order_identifier ON refund_requests(order_identifier);
CREATE INDEX IF NOT EXISTS idx_refund_requests_user_id ON refund_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_refund_requests_status ON refund_requests(status);
CREATE INDEX IF NOT EXISTS idx_refund_request_items_refund_request_id ON refund_request_items(refund_request_id);
CREATE INDEX IF NOT EXISTS idx_refund_request_items_order_item_id ON refund_request_items(order_item_id);

-- Add RLS policies for refund_requests
ALTER TABLE refund_requests ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own refund requests" ON refund_requests;
DROP POLICY IF EXISTS "Users can create refund requests" ON refund_requests;
DROP POLICY IF EXISTS "Users can update their own pending refund requests" ON refund_requests;
DROP POLICY IF EXISTS "Merchants can view approved refund requests for their products" ON refund_requests;
DROP POLICY IF EXISTS "Admins can view all refund requests" ON refund_requests;
DROP POLICY IF EXISTS "Admins can update refund requests" ON refund_requests;

-- Policy: Users can view their own refund requests
CREATE POLICY "Users can view their own refund requests" ON refund_requests
    FOR SELECT
    USING (auth.uid() = user_id);

-- Policy: Users can create refund requests for their own orders
CREATE POLICY "Users can create refund requests" ON refund_requests
    FOR INSERT
    WITH CHECK (
        auth.uid() = user_id
        AND EXISTS (
            SELECT 1 FROM orders
            WHERE orders.id = refund_requests.order_id
            AND orders.user_id = auth.uid()
            AND orders.status = 'completed'
        )
    );

-- Policy: Users can update their own pending refund requests (e.g., to add images)
CREATE POLICY "Users can update their own pending refund requests" ON refund_requests
    FOR UPDATE
    USING (
        auth.uid() = user_id
        AND status = 'pending'
    )
    WITH CHECK (
        auth.uid() = user_id
        AND status = 'pending'
    );

-- Policy: Merchants can view approved refund requests for orders where they are the product owner
CREATE POLICY "Merchants can view approved refund requests for their products" ON refund_requests
    FOR SELECT
    USING (
        status = 'approved'
        AND EXISTS (
            SELECT 1 FROM orders
            WHERE orders.id = refund_requests.order_id
            AND orders.product_owner_id = auth.uid()
        )
    );

-- Policy: Admins can view all refund requests
-- Note: Admin policies are optional - they won't block regular users
-- Admins will be able to view all refund requests once admin functionality is set up
-- For now, regular users can access their own refund requests via the user policy above
-- Uncomment and modify when admin table or admin user_type is available:
-- CREATE POLICY "Admins can view all refund requests" ON refund_requests
--     FOR SELECT
--     USING (
--         EXISTS (
--             SELECT 1 FROM users
--             WHERE users.id = auth.uid()
--             AND users.user_type = 'admin'
--         )
--     );

-- Policy: Admins can update refund request status
-- Note: Admin policies are optional - they won't block regular users
-- Admins will be able to update refund requests once admin functionality is set up
-- For now, regular users can update their own pending refund requests via the user policy above
-- Uncomment and modify when admin table or admin user_type is available:
-- CREATE POLICY "Admins can update refund requests" ON refund_requests
--     FOR UPDATE
--     USING (
--         EXISTS (
--             SELECT 1 FROM users
--             WHERE users.id = auth.uid()
--             AND users.user_type = 'admin'
--         )
--     );

-- Add RLS policies for refund_request_items
ALTER TABLE refund_request_items ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their refund request items" ON refund_request_items;
DROP POLICY IF EXISTS "Users can create refund request items" ON refund_request_items;
DROP POLICY IF EXISTS "Merchants can view refund request items for their products" ON refund_request_items;
DROP POLICY IF EXISTS "Admins can view all refund request items" ON refund_request_items;

-- Policy: Users can view refund request items for their own refund requests
CREATE POLICY "Users can view their refund request items" ON refund_request_items
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM refund_requests
            WHERE refund_requests.id = refund_request_items.refund_request_id
            AND refund_requests.user_id = auth.uid()
        )
    );

-- Policy: Users can create refund request items for their own refund requests
CREATE POLICY "Users can create refund request items" ON refund_request_items
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM refund_requests
            WHERE refund_requests.id = refund_request_items.refund_request_id
            AND refund_requests.user_id = auth.uid()
            AND refund_requests.status = 'pending'
        )
    );

-- Policy: Merchants can view refund request items for approved refund requests where they are the product owner
CREATE POLICY "Merchants can view refund request items for their products" ON refund_request_items
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM refund_requests
            INNER JOIN orders ON orders.id = refund_requests.order_id
            WHERE refund_requests.id = refund_request_items.refund_request_id
            AND refund_requests.status = 'approved'
            AND orders.product_owner_id = auth.uid()
        )
    );

-- Policy: Admins can view all refund request items
-- Note: Admin policies are optional - they won't block regular users
-- Admins will be able to view all refund request items once admin functionality is set up
-- For now, regular users can access their own refund request items via the user policy above
-- Uncomment and modify when admin table or admin user_type is available:
-- CREATE POLICY "Admins can view all refund request items" ON refund_request_items
--     FOR SELECT
--     USING (
--         EXISTS (
--             SELECT 1 FROM users
--             WHERE users.id = auth.uid()
--             AND users.user_type = 'admin'
--         )
--     );

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_refund_requests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if exists before creating
DROP TRIGGER IF EXISTS trigger_update_refund_requests_updated_at ON refund_requests;

CREATE TRIGGER trigger_update_refund_requests_updated_at
    BEFORE UPDATE ON refund_requests
    FOR EACH ROW
    EXECUTE FUNCTION update_refund_requests_updated_at();

-- Add trigger function to automatically populate order_identifier when a refund request is created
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

-- Create trigger to auto-populate order_identifier
DROP TRIGGER IF EXISTS trigger_set_refund_request_order_identifier ON refund_requests;

CREATE TRIGGER trigger_set_refund_request_order_identifier
    BEFORE INSERT OR UPDATE ON refund_requests
    FOR EACH ROW
    WHEN (NEW.order_identifier IS NULL)
    EXECUTE FUNCTION set_refund_request_order_identifier();

-- Add trigger function to automatically populate admin_refund_amount and merchant_refund_amount
-- when a refund_request_item is created
CREATE OR REPLACE FUNCTION set_refund_request_item_amounts()
RETURNS TRIGGER AS $$
DECLARE
    order_item_price DECIMAL(10,2);
    order_item_admin_price DECIMAL(10,2);
BEGIN
    -- Get the order_item prices
    SELECT 
        oi.product_price,
        COALESCE(oi.admin_price, oi.product_price)
    INTO 
        order_item_price,
        order_item_admin_price
    FROM order_items oi
    WHERE oi.id = NEW.order_item_id;
    
    -- If order_item not found, use refund_amount as fallback
    IF order_item_price IS NULL THEN
        order_item_price := NEW.refund_amount / NULLIF(NEW.quantity, 0);
        order_item_admin_price := NEW.refund_amount / NULLIF(NEW.quantity, 0);
    END IF;
    
    -- Set admin_refund_amount if not provided (customer/admin price)
    IF NEW.admin_refund_amount IS NULL THEN
        NEW.admin_refund_amount := order_item_admin_price * NEW.quantity;
    END IF;
    
    -- Set merchant_refund_amount if not provided (merchant price)
    IF NEW.merchant_refund_amount IS NULL THEN
        NEW.merchant_refund_amount := order_item_price * NEW.quantity;
    END IF;
    
    -- If refund_amount is not set, use admin_refund_amount for backward compatibility
    IF NEW.refund_amount IS NULL THEN
        NEW.refund_amount := NEW.admin_refund_amount;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-populate refund amounts
DROP TRIGGER IF EXISTS trigger_set_refund_request_item_amounts ON refund_request_items;

CREATE TRIGGER trigger_set_refund_request_item_amounts
    BEFORE INSERT OR UPDATE ON refund_request_items
    FOR EACH ROW
    WHEN (NEW.admin_refund_amount IS NULL OR NEW.merchant_refund_amount IS NULL)
    EXECUTE FUNCTION set_refund_request_item_amounts();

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
COMMENT ON TABLE refund_requests IS 'Stores refund requests from customers. One request per order.';
COMMENT ON TABLE refund_request_items IS 'Stores individual items included in a refund request.';
COMMENT ON COLUMN refund_requests.image_urls IS 'Array of image URLs (max 10) uploaded by customer for refund request.';
COMMENT ON COLUMN refund_requests.refund_amount IS 'Total refund amount for backward compatibility (same as admin_refund_amount - customer-facing admin price).';
COMMENT ON COLUMN refund_requests.admin_refund_amount IS 'Total refund amount at customer/admin price (what customer paid). This is what customers see and are refunded.';
COMMENT ON COLUMN refund_requests.merchant_refund_amount IS 'Total refund amount at merchant price (what merchant receives back). This is what merchants see.';
COMMENT ON COLUMN refund_requests.order_identifier IS 'Merchant-prefixed order ID (e.g., "JO001", "AB1234") from the orders table for easier reference and display.';
COMMENT ON COLUMN refund_request_items.refund_amount IS 'Refund amount for backward compatibility (same as admin_refund_amount - customer-facing price).';
COMMENT ON COLUMN refund_request_items.admin_refund_amount IS 'Refund amount at customer/admin price (what customer paid). This is what customers see and are refunded.';
COMMENT ON COLUMN refund_request_items.merchant_refund_amount IS 'Refund amount at merchant price (what merchant receives back). This is what merchants see.';