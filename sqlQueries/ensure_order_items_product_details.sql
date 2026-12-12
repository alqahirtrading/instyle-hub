-- Ensure Order Items Table Has All Product Detail Columns
-- This script ensures all product detail columns exist in order_items table
-- Run this to make sure product details are stored during checkout

-- ========================================
-- Add Product Detail Columns (if not exist)
-- ========================================

-- Basic product details
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_description TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS admin_price DECIMAL(10,2);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS total_price_admin DECIMAL(10,2);

-- Product images and category
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_image_urls JSONB DEFAULT '[]'::jsonb;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_category_name VARCHAR(255);

-- Product metadata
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

-- Product variant information
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS selected_size VARCHAR(50);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS selected_color VARCHAR(50);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS selected_variant JSONB DEFAULT '{}'::jsonb;

-- Order management fields
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS item_status VARCHAR(20) DEFAULT 'ordered' 
  CHECK (item_status IN ('ordered', 'processing', 'packed', 'shipped', 'delivered', 'returned', 'cancelled'));
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS item_notes TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS return_reason TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS return_date TIMESTAMP WITH TIME ZONE;

-- Add updated_at column if it doesn't exist
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- ========================================
-- Create Trigger for updated_at
-- ========================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_order_items_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS trigger_update_order_items_updated_at ON order_items;
CREATE TRIGGER trigger_update_order_items_updated_at
    BEFORE UPDATE ON order_items
    FOR EACH ROW
    EXECUTE FUNCTION update_order_items_updated_at();

-- ========================================
-- Verification Query
-- ========================================

-- Verify all columns exist
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'order_items' 
AND table_schema = 'public'
AND column_name LIKE 'product_%' OR column_name IN ('selected_size', 'selected_color', 'selected_variant', 'item_status', 'item_notes')
ORDER BY column_name;

-- Show success message
SELECT 'Order items table enhanced successfully! All product detail columns are now available.' as status;
