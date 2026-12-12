-- Migration: Add SKU column to products table
-- SKU format: [STORE_PREFIX][LICENSE_LAST_3]-[PRODUCT_NAME_PREFIX]-[SEQUENTIAL]
-- Example: "AT341-MAT-001" where AT = store prefix, 341 = license suffix, MAT = product name prefix, 001 = sequential

-- Step 1: Add sku column to products table
ALTER TABLE products
ADD COLUMN IF NOT EXISTS sku VARCHAR(100);

-- Step 2: Add index for faster SKU lookups
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku) WHERE sku IS NOT NULL;

-- Step 3: Add unique constraint per merchant (SKUs can repeat across merchants)
-- Note: We'll handle uniqueness per merchant in the generation function
-- For now, we'll just add a regular index

-- Verify the column was added
SELECT column_name, data_type, character_maximum_length, is_nullable
FROM information_schema.columns
WHERE table_name = 'products' AND column_name = 'sku';

