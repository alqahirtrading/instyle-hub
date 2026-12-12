-- Migration script to convert sizes and colors to variants structure
-- This script combines existing sizes and colors into size-color combinations

-- First, add the new has_variants and variants columns
ALTER TABLE products ADD COLUMN IF NOT EXISTS has_variants BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS variants JSONB DEFAULT '[]'::jsonb;

-- Convert existing sizes and colors to variants
UPDATE products 
SET variants = (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', CONCAT('variant-', generate_series),
      'size', size_value,
      'color', color_value,
      'quantity', COALESCE(quantity, 0)
    )
  )
  FROM (
    SELECT DISTINCT 
      s.size_value,
      c.color_value,
      COALESCE(p.quantity, 0) as quantity,
      ROW_NUMBER() OVER () as generate_series
    FROM products p
    CROSS JOIN jsonb_array_elements_text(COALESCE(p.sizes, '[]'::jsonb)) AS s(size_value)
    CROSS JOIN jsonb_array_elements_text(COALESCE(p.colors, '[]'::jsonb)) AS c(color_value)
    WHERE p.id = products.id
      AND p.has_sizes = true 
      AND p.has_colors = true
      AND p.sizes IS NOT NULL 
      AND p.colors IS NOT NULL
      AND jsonb_array_length(p.sizes) > 0
      AND jsonb_array_length(p.colors) > 0
  ) combinations
)
WHERE has_sizes = true 
  AND has_colors = true
  AND sizes IS NOT NULL 
  AND colors IS NOT NULL
  AND jsonb_array_length(sizes) > 0
  AND jsonb_array_length(colors) > 0;

-- Handle products with only sizes (no colors)
UPDATE products 
SET variants = (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', CONCAT('variant-', generate_series),
      'size', size_value,
      'color', NULL,
      'quantity', COALESCE(quantity, 0)
    )
  )
  FROM (
    SELECT 
      size_value,
      COALESCE(quantity, 0) as quantity,
      ROW_NUMBER() OVER () as generate_series
    FROM jsonb_array_elements_text(sizes) AS size_value
  ) size_data
)
WHERE has_sizes = true 
  AND (has_colors = false OR colors IS NULL OR jsonb_array_length(colors) = 0)
  AND sizes IS NOT NULL 
  AND jsonb_array_length(sizes) > 0;

-- Handle products with only colors (no sizes)
UPDATE products 
SET variants = (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', CONCAT('variant-', generate_series),
      'size', NULL,
      'color', color_value,
      'quantity', COALESCE(quantity, 0)
    )
  )
  FROM (
    SELECT 
      color_value,
      COALESCE(quantity, 0) as quantity,
      ROW_NUMBER() OVER () as generate_series
    FROM jsonb_array_elements_text(colors) AS color_value
  ) color_data
)
WHERE has_colors = true 
  AND (has_sizes = false OR sizes IS NULL OR jsonb_array_length(sizes) = 0)
  AND colors IS NOT NULL 
  AND jsonb_array_length(colors) > 0;

-- Set has_variants to true for products that have variants
UPDATE products 
SET has_variants = true
WHERE variants IS NOT NULL 
  AND jsonb_array_length(variants) > 0;

-- Update total quantity based on variants
UPDATE products 
SET quantity = (
  SELECT COALESCE(SUM((value->>'quantity')::integer), 0) 
  FROM jsonb_array_elements(variants) AS value
)
WHERE has_variants = true 
  AND variants IS NOT NULL 
  AND jsonb_array_length(variants) > 0;

-- Add comments to document the new structure (only if they don't exist)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_description 
        WHERE objoid = 'products'::regclass 
        AND objsubid = (SELECT attnum FROM pg_attribute WHERE attname = 'has_variants' AND attrelid = 'products'::regclass)
    ) THEN
        COMMENT ON COLUMN products.has_variants IS 'Whether the product has size/color variants';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_description 
        WHERE objoid = 'products'::regclass 
        AND objsubid = (SELECT attnum FROM pg_attribute WHERE attname = 'variants' AND attrelid = 'products'::regclass)
    ) THEN
        COMMENT ON COLUMN products.variants IS 'Array of variant objects: [{"id": "variant-1", "size": "S", "color": "Red", "quantity": 10}]';
    END IF;
END $$;

-- Note: We keep the old columns for backward compatibility but they can be removed later
-- ALTER TABLE products DROP COLUMN IF EXISTS has_sizes;
-- ALTER TABLE products DROP COLUMN IF EXISTS sizes;
-- ALTER TABLE products DROP COLUMN IF EXISTS has_colors;
-- ALTER TABLE products DROP COLUMN IF EXISTS colors;
