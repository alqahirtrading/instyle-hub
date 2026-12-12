-- Migration to add has_variants field to products table
-- This ensures consistency with the new variants structure

-- Add has_variants field if it doesn't exist
ALTER TABLE products ADD COLUMN IF NOT EXISTS has_variants BOOLEAN DEFAULT false;

-- Add variants field if it doesn't exist (JSONB array for variant objects)
ALTER TABLE products ADD COLUMN IF NOT EXISTS variants JSONB DEFAULT '[]'::jsonb;

-- Create index for has_variants field
CREATE INDEX IF NOT EXISTS idx_products_has_variants ON products(has_variants);

-- Create GIN index for variants JSONB field
CREATE INDEX IF NOT EXISTS idx_products_variants ON products USING GIN(variants);

-- Update existing products to set has_variants based on existing has_sizes or has_colors
UPDATE products 
SET has_variants = true 
WHERE (has_sizes = true OR has_colors = true) AND has_variants IS NULL;
