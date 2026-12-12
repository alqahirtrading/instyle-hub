-- Migration: Add admin_price and total_price_admin to order_items table
-- Date: 2024-12-13
-- Description: Adds admin_price and total_price_admin columns to order_items for dual pricing support
--              Backfills existing records with product_price values

-- Step 1: Add admin_price column to order_items table
ALTER TABLE order_items 
ADD COLUMN IF NOT EXISTS admin_price DECIMAL(10,2);

-- Step 2: Add total_price_admin column to order_items table
ALTER TABLE order_items 
ADD COLUMN IF NOT EXISTS total_price_admin DECIMAL(10,2);

-- Step 3: Backfill existing records
-- Set admin_price to product_price for existing records where admin_price is NULL
UPDATE order_items 
SET admin_price = product_price 
WHERE admin_price IS NULL;

-- Step 4: Calculate total_price_admin for existing records
-- Set total_price_admin = admin_price * quantity where total_price_admin is NULL
UPDATE order_items 
SET total_price_admin = admin_price * quantity 
WHERE total_price_admin IS NULL;

-- Step 5: Add comments to the new columns
COMMENT ON COLUMN order_items.admin_price IS 'Admin/customer price for the product at time of order';
COMMENT ON COLUMN order_items.total_price_admin IS 'Total price calculated from admin_price * quantity';

-- Step 6: Verify the migration
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'order_items' 
AND column_name IN ('admin_price', 'total_price_admin');

-- Step 7: Verify data backfill
SELECT 
    COUNT(*) as total_items,
    COUNT(admin_price) as items_with_admin_price,
    COUNT(total_price_admin) as items_with_total_price_admin
FROM order_items;
