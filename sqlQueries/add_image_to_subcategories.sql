-- Add image column to subcategories table
ALTER TABLE subcategories ADD COLUMN IF NOT EXISTS image TEXT;

COMMENT ON COLUMN subcategories.image IS 'URL of the subcategory image stored in Supabase Storage';

CREATE INDEX IF NOT EXISTS idx_subcategories_image ON subcategories(image) WHERE image IS NOT NULL;
