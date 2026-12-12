-- Safe migration script to transition to variant-specific quantities
-- This script handles all existing objects properly to avoid conflicts

-- Step 1: Create product_variants table if it doesn't exist
CREATE TABLE IF NOT EXISTS product_variants (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    
    -- Variant attributes
    size VARCHAR(50),
    color VARCHAR(50),
    condition VARCHAR(50),
    
    -- Variant-specific data
    quantity INTEGER DEFAULT 0 CHECK (quantity >= 0),
    price DECIMAL(10,2), -- Override product price if different
    sku VARCHAR(100), -- Stock Keeping Unit
    barcode VARCHAR(100),
    
    -- Variant images (if different from main product)
    variant_images JSONB DEFAULT '[]'::jsonb,
    
    -- Variant status
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'out_of_stock')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure unique combinations of product_id, size, color, and condition
    UNIQUE(product_id, size, color, condition)
);

-- Step 2: Add indexes for product variants (safe)
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_product_variants_status ON product_variants(status);
CREATE INDEX IF NOT EXISTS idx_product_variants_quantity ON product_variants(quantity);
CREATE INDEX IF NOT EXISTS idx_product_variants_sku ON product_variants(sku);

-- Step 3: Create function for product variants updated_at (safe)
CREATE OR REPLACE FUNCTION update_product_variants_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Step 4: Create trigger for product variants (safe)
DO $$ 
BEGIN
    -- Check if table exists before creating trigger
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'product_variants') THEN
        -- Drop existing trigger if it exists
        DROP TRIGGER IF EXISTS update_product_variants_updated_at ON product_variants;
        
        -- Create new trigger
        CREATE TRIGGER update_product_variants_updated_at 
            BEFORE UPDATE ON product_variants 
            FOR EACH ROW 
            EXECUTE FUNCTION update_product_variants_updated_at_column();
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error creating trigger: %', SQLERRM;
END $$;

-- Step 5: Enable RLS for product variants (safe)
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;

-- Step 6: Create RLS policies for product variants (safe)
DO $$ 
BEGIN
    -- Drop existing policies if they exist
    DROP POLICY IF EXISTS "Product variants are viewable by everyone" ON product_variants;
    DROP POLICY IF EXISTS "Users can create variants for their own products" ON product_variants;
    DROP POLICY IF EXISTS "Users can update variants for their own products" ON product_variants;
    DROP POLICY IF EXISTS "Users can delete variants for their own products" ON product_variants;
    
    -- Create new policies
    CREATE POLICY "Product variants are viewable by everyone" ON product_variants
        FOR SELECT USING (true);

    CREATE POLICY "Users can create variants for their own products" ON product_variants
        FOR INSERT WITH CHECK (
            EXISTS (
                SELECT 1 FROM products 
                WHERE products.id = product_variants.product_id 
                AND products.user_id = auth.uid()
            )
        );

    CREATE POLICY "Users can update variants for their own products" ON product_variants
        FOR UPDATE USING (
            EXISTS (
                SELECT 1 FROM products 
                WHERE products.id = product_variants.product_id 
                AND products.user_id = auth.uid()
            )
        );

    CREATE POLICY "Users can delete variants for their own products" ON product_variants
        FOR DELETE USING (
            EXISTS (
                SELECT 1 FROM products 
                WHERE products.id = product_variants.product_id 
                AND products.user_id = auth.uid()
            )
        );
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error creating policies: %', SQLERRM;
END $$;

-- Step 7: Migrate existing products to variants (safe)
INSERT INTO product_variants (product_id, quantity, price, status)
SELECT 
    id as product_id,
    COALESCE(quantity, 0) as quantity,
    price,
    CASE 
        WHEN status = 'active' THEN 'active'
        WHEN status = 'inactive' THEN 'inactive'
        ELSE 'out_of_stock'
    END as status
FROM products 
WHERE id NOT IN (
    SELECT DISTINCT product_id FROM product_variants
);

-- Step 8: Update order_items table (safe)
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS selected_size VARCHAR(50);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS selected_color VARCHAR(50);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS selected_condition VARCHAR(50);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS selected_sku VARCHAR(100);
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
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS item_status VARCHAR(50) DEFAULT 'ordered';
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS item_notes TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS return_reason TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS return_date DATE;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Step 9: Add indexes for order_items (safe)
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_variant_id ON order_items(product_variant_id);

-- Step 10: Create trigger for order_items (safe)
DO $$ 
BEGIN
    -- Check if table exists before creating trigger
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'order_items') THEN
        -- Drop existing trigger if it exists
        DROP TRIGGER IF EXISTS trigger_update_order_items_updated_at ON order_items;
        
        -- Create new trigger
        CREATE TRIGGER trigger_update_order_items_updated_at
            BEFORE UPDATE ON order_items
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error creating order_items trigger: %', SQLERRM;
END $$;

-- Step 11: Update user_addresses table (safe)
ALTER TABLE user_addresses ADD COLUMN IF NOT EXISTS full_address VARCHAR(500);
ALTER TABLE user_addresses ADD COLUMN IF NOT EXISTS latitude DECIMAL(10, 8);
ALTER TABLE user_addresses ADD COLUMN IF NOT EXISTS longitude DECIMAL(11, 8);

-- Step 12: Migrate existing address data (safe)
UPDATE user_addresses 
SET full_address = COALESCE(
    address_line1 || 
    CASE WHEN address_line2 IS NOT NULL AND address_line2 != '' THEN ', ' || address_line2 ELSE '' END ||
    ', ' || city || 
    CASE WHEN state IS NOT NULL AND state != '' THEN ', ' || state ELSE '' END ||
    ', ' || country ||
    CASE WHEN postal_code IS NOT NULL AND postal_code != '' THEN ' ' || postal_code ELSE '' END,
    'Address not specified'
)
WHERE full_address IS NULL;

-- Step 13: Create helper functions (safe)
CREATE OR REPLACE FUNCTION get_product_total_quantity(product_uuid UUID)
RETURNS INTEGER AS $$
BEGIN
    RETURN COALESCE(
        (SELECT SUM(quantity) 
         FROM product_variants 
         WHERE product_id = product_uuid 
         AND status = 'active'), 
        0
    );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION has_product_stock(product_uuid UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS(
        SELECT 1 
        FROM product_variants 
        WHERE product_id = product_uuid 
        AND quantity > 0 
        AND status = 'active'
    );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION decrement_variant_quantity(
    variant_uuid UUID,
    quantity_to_subtract INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
    current_quantity INTEGER;
BEGIN
    -- Get current quantity with row lock
    SELECT quantity INTO current_quantity
    FROM product_variants
    WHERE id = variant_uuid
    FOR UPDATE;
    
    -- Check if enough stock
    IF current_quantity < quantity_to_subtract THEN
        RETURN FALSE;
    END IF;
    
    -- Update quantity
    UPDATE product_variants
    SET quantity = quantity - quantity_to_subtract
    WHERE id = variant_uuid;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Step 14: Show migration summary
SELECT 
    'Safe migration completed successfully' as status,
    (SELECT COUNT(*) FROM products) as total_products,
    (SELECT COUNT(*) FROM product_variants) as total_variants,
    (SELECT COUNT(*) FROM order_items) as total_order_items;
