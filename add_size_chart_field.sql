-- Add has_size_chart field to existing products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS has_size_chart BOOLEAN DEFAULT false;

-- Add comment for documentation
COMMENT ON COLUMN products.has_size_chart IS 'Flag to indicate if the product has a size chart image';
