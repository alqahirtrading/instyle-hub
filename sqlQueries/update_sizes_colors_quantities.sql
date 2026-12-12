-- Migration script to update existing products to use new sizes and colors format with quantities
-- This script converts existing simple arrays to objects with quantities

-- Update existing sizes to new format
UPDATE products 
SET sizes = (
  SELECT jsonb_agg(
    jsonb_build_object(
      'size', size_value,
      'quantity', COALESCE(quantity, 0)
    )
  )
  FROM jsonb_array_elements_text(sizes) AS size_value
)
WHERE has_sizes = true 
  AND sizes IS NOT NULL 
  AND jsonb_typeof(sizes) = 'array'
  AND jsonb_array_length(sizes) > 0;

-- Update existing colors to new format
UPDATE products 
SET colors = (
  SELECT jsonb_agg(
    jsonb_build_object(
      'color', color_value,
      'quantity', COALESCE(quantity, 0)
    )
  )
  FROM jsonb_array_elements_text(colors) AS color_value
)
WHERE has_colors = true 
  AND colors IS NOT NULL 
  AND jsonb_typeof(colors) = 'array'
  AND jsonb_array_length(colors) > 0;

-- Update total quantity based on sizes and colors
UPDATE products 
SET quantity = (
  CASE 
    WHEN has_sizes = true AND sizes IS NOT NULL AND jsonb_array_length(sizes) > 0 THEN
      (SELECT COALESCE(SUM((value->>'quantity')::integer), 0) FROM jsonb_array_elements(sizes) AS value)
    WHEN has_colors = true AND colors IS NOT NULL AND jsonb_array_length(colors) > 0 THEN
      (SELECT COALESCE(SUM((value->>'quantity')::integer), 0) FROM jsonb_array_elements(colors) AS value)
    ELSE quantity
  END
)
WHERE (has_sizes = true AND sizes IS NOT NULL AND jsonb_array_length(sizes) > 0)
   OR (has_colors = true AND colors IS NOT NULL AND jsonb_array_length(colors) > 0);

-- Add comments to document the new structure
COMMENT ON COLUMN products.sizes IS 'Array of objects with size and quantity: [{"size": "S", "quantity": 10}, {"size": "M", "quantity": 15}]';
COMMENT ON COLUMN products.colors IS 'Array of objects with color and quantity: [{"color": "Red", "quantity": 20}, {"color": "Blue", "quantity": 15}]';
