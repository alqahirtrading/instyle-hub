-- Add video fields to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS has_videos BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS video_urls JSONB DEFAULT '[]'::jsonb;

-- Add comments for documentation
COMMENT ON COLUMN products.has_videos IS 'Flag to indicate if the product has videos';
COMMENT ON COLUMN products.video_urls IS 'Array of video URLs for the product';
