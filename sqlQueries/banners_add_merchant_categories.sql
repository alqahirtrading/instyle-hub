-- Migration script to add merchant_id and category_id fields to banners table
-- This adds optional fields for merchant association and category filtering

-- Step 1: Add merchant_id column (nullable, foreign key to users table)
ALTER TABLE banners 
ADD COLUMN IF NOT EXISTS merchant_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- Step 2: Add merchant_name column (nullable, stores merchant name for quick access)
ALTER TABLE banners 
ADD COLUMN IF NOT EXISTS merchant_name VARCHAR(255);

-- Step 3: Add category_id column (nullable, foreign key to categories table)
ALTER TABLE banners 
ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES categories(id) ON DELETE SET NULL;

-- Step 4: Add category_name column (nullable, stores category name for quick access)
ALTER TABLE banners 
ADD COLUMN IF NOT EXISTS category_name VARCHAR(255);

-- Step 5: Create index on merchant_id for better query performance
CREATE INDEX IF NOT EXISTS idx_banners_merchant_id ON banners(merchant_id);

-- Step 6: Create index on merchant_name for search/filtering
CREATE INDEX IF NOT EXISTS idx_banners_merchant_name ON banners(merchant_name);

-- Step 7: Create index on category_id for better query performance
CREATE INDEX IF NOT EXISTS idx_banners_category_id ON banners(category_id);

-- Step 8: Create index on category_name for search/filtering
CREATE INDEX IF NOT EXISTS idx_banners_category_name ON banners(category_name);

-- Step 9: Add comments to document the new fields
COMMENT ON COLUMN banners.merchant_id IS 'Optional reference to a merchant (user with user_type = merchant)';
COMMENT ON COLUMN banners.merchant_name IS 'Optional merchant name stored for quick access (denormalized from users table)';
COMMENT ON COLUMN banners.category_id IS 'Optional reference to a single category that this banner applies to';
COMMENT ON COLUMN banners.category_name IS 'Optional category name stored for quick access (denormalized from categories table)';

-- Step 10: Migration from category_ids (if exists) to category_id
-- If category_ids column exists and has data, migrate the first category to category_id
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'banners' AND column_name = 'category_ids'
  ) THEN
    -- Migrate data: take the first category from category_ids array and set it as category_id
    UPDATE banners
    SET category_id = (
      SELECT (category_ids::jsonb->>0)::uuid
      WHERE category_ids IS NOT NULL 
        AND jsonb_typeof(category_ids) = 'array'
        AND jsonb_array_length(category_ids) > 0
    )
    WHERE category_id IS NULL 
      AND category_ids IS NOT NULL
      AND jsonb_typeof(category_ids) = 'array'
      AND jsonb_array_length(category_ids) > 0;
    
    -- Optional: Drop the old category_ids column after migration
    -- Uncomment the line below if you want to remove the old column
    -- ALTER TABLE banners DROP COLUMN IF EXISTS category_ids;
  END IF;
END $$;

-- Step 11: Populate merchant_name from users table for existing records
UPDATE banners b
SET merchant_name = COALESCE(u.store_name, u.name, u.email)
FROM users u
WHERE b.merchant_id = u.id
  AND b.merchant_name IS NULL
  AND u.user_type = 'merchant';

-- Step 12: Populate category_name from categories table for existing records
UPDATE banners b
SET category_name = c.name
FROM categories c
WHERE b.category_id = c.id
  AND b.category_name IS NULL;

