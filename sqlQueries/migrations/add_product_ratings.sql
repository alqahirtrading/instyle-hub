-- Migration: Add product ratings columns and backfill existing data
-- This script adds average_rating and review_count columns to the products table,
-- creates the necessary functions and triggers, and backfills existing products with their ratings.

-- Step 1: Add columns to products table (if they don't exist)
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS average_rating DECIMAL(3,1) DEFAULT 0.0 CHECK (average_rating >= 0 AND average_rating <= 5),
  ADD COLUMN IF NOT EXISTS review_count INTEGER DEFAULT 0 CHECK (review_count >= 0);

-- Step 2: Create indexes for performance (if they don't exist)
CREATE INDEX IF NOT EXISTS idx_products_average_rating ON products(average_rating);
CREATE INDEX IF NOT EXISTS idx_products_review_count ON products(review_count);

-- Step 3: Create or replace the function to update product ratings
CREATE OR REPLACE FUNCTION update_product_ratings(product_id_param UUID)
RETURNS VOID AS $$
DECLARE
    avg_rating DECIMAL(3,1);
    total_reviews INTEGER;
BEGIN
    -- Calculate average rating and count reviews for the product
    SELECT 
        COALESCE(AVG(rating)::DECIMAL(3,1), 0.0),
        COUNT(*)
    INTO 
        avg_rating,
        total_reviews
    FROM reviews
    WHERE product_id = product_id_param;
    
    -- Update the product with calculated values
    UPDATE products
    SET 
        average_rating = avg_rating,
        review_count = total_reviews,
        updated_at = NOW()
    WHERE id = product_id_param;
END;
$$ LANGUAGE plpgsql;

-- Step 4: Create or replace the trigger function for reviews table
CREATE OR REPLACE FUNCTION update_product_ratings_trigger()
RETURNS TRIGGER AS $$
DECLARE
    target_product_id UUID;
BEGIN
    -- Determine which product_id to update
    IF TG_OP = 'DELETE' THEN
        target_product_id := OLD.product_id;
    ELSE
        target_product_id := NEW.product_id;
    END IF;
    
    -- Update the product ratings
    PERFORM update_product_ratings(target_product_id);
    
    -- Return appropriate record
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Step 5: Drop existing triggers if they exist (to avoid duplicates)
DROP TRIGGER IF EXISTS trigger_update_product_ratings_on_insert ON reviews;
DROP TRIGGER IF EXISTS trigger_update_product_ratings_on_update ON reviews;
DROP TRIGGER IF EXISTS trigger_update_product_ratings_on_delete ON reviews;

-- Step 6: Create triggers on reviews table
-- Trigger for INSERT: Update product ratings when a new review is added
CREATE TRIGGER trigger_update_product_ratings_on_insert
    AFTER INSERT ON reviews
    FOR EACH ROW
    EXECUTE FUNCTION update_product_ratings_trigger();

-- Trigger for UPDATE: Update product ratings when a review rating is changed
CREATE TRIGGER trigger_update_product_ratings_on_update
    AFTER UPDATE OF rating ON reviews
    FOR EACH ROW
    WHEN (OLD.rating IS DISTINCT FROM NEW.rating)
    EXECUTE FUNCTION update_product_ratings_trigger();

-- Trigger for DELETE: Update product ratings when a review is deleted
CREATE TRIGGER trigger_update_product_ratings_on_delete
    AFTER DELETE ON reviews
    FOR EACH ROW
    EXECUTE FUNCTION update_product_ratings_trigger();

-- Step 7: Backfill existing products with their current ratings
-- This updates all existing products with their calculated ratings from reviews
DO $$
DECLARE
    product_record RECORD;
BEGIN
    -- Loop through all products and update their ratings
    FOR product_record IN SELECT id FROM products
    LOOP
        PERFORM update_product_ratings(product_record.id);
    END LOOP;
END $$;

-- Step 8: Verify the migration
-- This query shows products with their ratings (for verification)
-- Uncomment to run manually for verification:
-- SELECT 
--     id,
--     name,
--     average_rating,
--     review_count,
--     (SELECT COUNT(*) FROM reviews WHERE product_id = products.id) as actual_review_count,
--     (SELECT COALESCE(AVG(rating), 0) FROM reviews WHERE product_id = products.id) as actual_avg_rating
-- FROM products
-- ORDER BY review_count DESC
-- LIMIT 10;

