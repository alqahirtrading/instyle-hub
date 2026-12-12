-- Test script to verify variants migration
-- Run this after the migration to check if everything worked correctly

-- Check if new columns exist
SELECT 
    column_name, 
    data_type, 
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'products' 
    AND column_name IN ('has_variants', 'variants', 'has_sizes', 'has_colors', 'sizes', 'colors')
ORDER BY column_name;

-- Check products with variants
SELECT 
    id,
    name,
    has_variants,
    jsonb_array_length(variants) as variant_count,
    variants
FROM products 
WHERE has_variants = true 
    AND jsonb_array_length(variants) > 0
LIMIT 5;

-- Check products with legacy data (should still exist for backward compatibility)
SELECT 
    id,
    name,
    has_sizes,
    has_colors,
    jsonb_array_length(COALESCE(sizes, '[]'::jsonb)) as sizes_count,
    jsonb_array_length(COALESCE(colors, '[]'::jsonb)) as colors_count
FROM products 
WHERE (has_sizes = true OR has_colors = true)
LIMIT 5;

-- Check total quantity calculation
SELECT 
    id,
    name,
    quantity,
    has_variants,
    CASE 
        WHEN has_variants = true THEN 
            (SELECT COALESCE(SUM((value->>'quantity')::integer), 0) 
             FROM jsonb_array_elements(variants) AS value)
        ELSE quantity
    END as calculated_quantity
FROM products 
WHERE has_variants = true
LIMIT 5;
