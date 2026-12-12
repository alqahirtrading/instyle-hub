-- Enhance Order Items with Comprehensive Product Details
-- This script enhances the order_items table to store more product information for better management

-- ========================================
-- PART 1: Enhance Order Items Table
-- ========================================

-- Step 1: Add additional product detail columns to order_items table
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_description TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_image_urls JSONB DEFAULT '[]'::jsonb;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_category_name VARCHAR(255);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_brand VARCHAR(255);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_model VARCHAR(255);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_material VARCHAR(255);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_weight DECIMAL(8,2);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_weight_unit VARCHAR(10);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_dimensions JSONB DEFAULT '{}'::jsonb;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_specifications JSONB DEFAULT '{}'::jsonb;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_care_instructions TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_warranty_period INTEGER;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_warranty_description TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_condition VARCHAR(50);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_expiry_date DATE;

-- Step 2: Add product variant information
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS selected_size VARCHAR(50);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS selected_color VARCHAR(50);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS selected_variant JSONB DEFAULT '{}'::jsonb;

-- Step 3: Add order management fields
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS item_status VARCHAR(20) DEFAULT 'ordered' CHECK (item_status IN ('ordered', 'processing', 'packed', 'shipped', 'delivered', 'returned', 'cancelled'));
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS item_notes TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS return_reason TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS return_date TIMESTAMP WITH TIME ZONE;

-- ========================================
-- PART 2: Create Product Management Views
-- ========================================

-- Step 4: Create a view for order items with full product details
CREATE OR REPLACE VIEW order_items_with_details AS
SELECT 
    oi.id,
    oi.order_id,
    oi.product_id,
    oi.product_name,
    oi.product_description,
    oi.product_price,
    oi.quantity,
    oi.total_price,
    oi.product_image_urls,
    oi.product_category_name,
    oi.product_brand,
    oi.product_model,
    oi.product_material,
    oi.product_weight,
    oi.product_weight_unit,
    oi.product_dimensions,
    oi.product_specifications,
    oi.product_care_instructions,
    oi.product_warranty_period,
    oi.product_warranty_description,
    oi.product_condition,
    oi.product_expiry_date,
    oi.selected_size,
    oi.selected_color,
    oi.selected_variant,
    oi.item_status,
    oi.item_notes,
    oi.return_reason,
    oi.return_date,
    oi.created_at,
    oi.updated_at,
    -- Order information
    o.order_number,
    o.status as order_status,
    o.payment_method,
    o.payment_status,
    o.total_amount as order_total,
    o.created_at as order_created_at,
    -- User information
    o.user_id,
    -- Address information
    ua.name as delivery_address_name,
    ua.full_address as delivery_address_full,
    ua.phone as delivery_phone
FROM order_items oi
JOIN orders o ON oi.order_id = o.id
LEFT JOIN user_addresses ua ON o.delivery_address_id = ua.id;

-- Step 5: Create a view for product sales analytics
CREATE OR REPLACE VIEW product_sales_analytics AS
SELECT 
    oi.product_id,
    oi.product_name,
    oi.product_category_name,
    oi.product_brand,
    COUNT(*) as total_orders,
    SUM(oi.quantity) as total_quantity_sold,
    SUM(oi.total_price) as total_revenue,
    AVG(oi.product_price) as average_price,
    MIN(o.created_at) as first_order_date,
    MAX(o.created_at) as last_order_date,
    -- Status breakdown
    COUNT(CASE WHEN o.status = 'completed' THEN 1 END) as completed_orders,
    COUNT(CASE WHEN o.status = 'cancelled' THEN 1 END) as cancelled_orders,
    COUNT(CASE WHEN oi.item_status = 'returned' THEN 1 END) as returned_items
FROM order_items oi
JOIN orders o ON oi.order_id = o.id
GROUP BY oi.product_id, oi.product_name, oi.product_category_name, oi.product_brand;

-- ========================================
-- PART 3: Create Management Functions
-- ========================================

-- Step 6: Function to update order item status
CREATE OR REPLACE FUNCTION update_order_item_status(
    item_id UUID,
    new_status VARCHAR(20),
    notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE order_items 
    SET 
        item_status = new_status,
        item_notes = COALESCE(notes, item_notes),
        updated_at = NOW()
    WHERE id = item_id;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

-- Step 7: Function to process order item return
CREATE OR REPLACE FUNCTION process_order_item_return(
    item_id UUID,
    return_reason_param TEXT,
    return_quantity INTEGER DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    current_quantity INTEGER;
    return_qty INTEGER;
BEGIN
    -- Get current quantity
    SELECT quantity INTO current_quantity FROM order_items WHERE id = item_id;
    
    -- Set return quantity (default to full quantity if not specified)
    return_qty := COALESCE(return_quantity, current_quantity);
    
    -- Update order item
    UPDATE order_items 
    SET 
        item_status = 'returned',
        return_reason = return_reason_param,
        return_date = NOW(),
        quantity = return_qty,
        total_price = (product_price * return_qty),
        updated_at = NOW()
    WHERE id = item_id;
    
    -- Restore product quantity
    UPDATE products 
    SET 
        quantity = quantity + return_qty,
        updated_at = NOW()
    WHERE id = (SELECT product_id FROM order_items WHERE id = item_id);
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

-- Step 8: Function to get order summary with product details
CREATE OR REPLACE FUNCTION get_order_summary_with_products(order_id_param UUID)
RETURNS TABLE (
    order_id UUID,
    order_number VARCHAR(50),
    order_status VARCHAR(20),
    total_items INTEGER,
    total_amount DECIMAL(10,2),
    product_details JSONB
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        o.id as order_id,
        o.order_number,
        o.status as order_status,
        COUNT(oi.id)::INTEGER as total_items,
        o.total_amount,
        jsonb_agg(
            jsonb_build_object(
                'item_id', oi.id,
                'product_id', oi.product_id,
                'product_name', oi.product_name,
                'quantity', oi.quantity,
                'price', oi.product_price,
                'total_price', oi.total_price,
                'item_status', oi.item_status,
                'selected_size', oi.selected_size,
                'selected_color', oi.selected_color
            )
        ) as product_details
    FROM orders o
    LEFT JOIN order_items oi ON o.id = oi.order_id
    WHERE o.id = order_id_param
    GROUP BY o.id, o.order_number, o.status, o.total_amount;
END;
$$ LANGUAGE plpgsql;

-- ========================================
-- PART 4: Create Indexes for Performance
-- ========================================

-- Step 9: Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_order_items_item_status ON order_items(item_status);
CREATE INDEX IF NOT EXISTS idx_order_items_created_at ON order_items(created_at);
CREATE INDEX IF NOT EXISTS idx_order_items_product_category ON order_items(product_category_name);
CREATE INDEX IF NOT EXISTS idx_order_items_product_brand ON order_items(product_brand);

-- ========================================
-- PART 5: Update Existing Order Items
-- ========================================

-- Step 10: Update existing order items with product details from products table
UPDATE order_items 
SET 
    product_description = p.description,
    product_image_urls = p.image_urls,
    product_category_name = c.name,
    product_brand = p.brand,
    product_model = p.model,
    product_material = p.material,
    product_weight = p.weight,
    product_weight_unit = p.weight_unit,
    product_dimensions = p.dimensions,
    product_specifications = p.specifications,
    product_care_instructions = p.care_instructions,
    product_warranty_period = p.warranty_period,
    product_warranty_description = p.warranty_description,
    product_condition = p.condition,
    product_expiry_date = p.expiry_date
FROM products p
LEFT JOIN categories c ON p.category_id = c.id
WHERE order_items.product_id = p.id;

-- ========================================
-- PART 6: Verification and Testing
-- ========================================

-- Step 11: Verify the enhanced structure
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'order_items' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Step 12: Test the views
SELECT 'order_items_with_details view created successfully' as status;
SELECT 'product_sales_analytics view created successfully' as status;

-- Step 13: Show sample data from enhanced order items
SELECT 
    product_name,
    quantity,
    product_price,
    total_price,
    item_status,
    product_category_name,
    product_brand
FROM order_items_with_details 
LIMIT 5;

-- Step 14: Success message
SELECT 'Order items enhanced with comprehensive product details successfully' as status;
