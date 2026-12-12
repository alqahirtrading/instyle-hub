-- Insert promoted products for user 59b63dbd-f47d-4bbc-aa67-8ff427575738
-- This script creates at least 6 promotions using the products created in insert_products_for_user.sql

DO $$
DECLARE
    target_user_id UUID := '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid;
    -- Product IDs (will be fetched dynamically)
    tshirt_id UUID;
    jeans_id UUID;
    jacket_id UUID;
    headphones_id UUID;
    watch_id UUID;
    lipstick_id UUID;
    -- Time variables
    now_time TIMESTAMP WITH TIME ZONE := NOW();
    future_7_days TIMESTAMP WITH TIME ZONE := NOW() + INTERVAL '7 days';
    future_14_days TIMESTAMP WITH TIME ZONE := NOW() + INTERVAL '14 days';
    future_30_days TIMESTAMP WITH TIME ZONE := NOW() + INTERVAL '30 days';
    past_7_days TIMESTAMP WITH TIME ZONE := NOW() - INTERVAL '7 days';
BEGIN
    -- Get product IDs for the products we created
    SELECT id INTO tshirt_id 
    FROM products 
    WHERE user_id = target_user_id 
    AND name = 'Classic White Cotton T-Shirt' 
    LIMIT 1;
    
    SELECT id INTO jeans_id 
    FROM products 
    WHERE user_id = target_user_id 
    AND name = 'Slim Fit Denim Jeans' 
    LIMIT 1;
    
    SELECT id INTO jacket_id 
    FROM products 
    WHERE user_id = target_user_id 
    AND name = 'Leather Jacket' 
    LIMIT 1;
    
    SELECT id INTO headphones_id 
    FROM products 
    WHERE user_id = target_user_id 
    AND name = 'Wireless Bluetooth Headphones' 
    LIMIT 1;
    
    SELECT id INTO watch_id 
    FROM products 
    WHERE user_id = target_user_id 
    AND name = 'Smart Watch Series 5' 
    LIMIT 1;
    
    SELECT id INTO lipstick_id 
    FROM products 
    WHERE user_id = target_user_id 
    AND name = 'Matte Lipstick Set - 6 Shades' 
    LIMIT 1;
    
    -- Check if products exist before creating promotions
    IF tshirt_id IS NULL OR jeans_id IS NULL OR jacket_id IS NULL OR 
       headphones_id IS NULL OR watch_id IS NULL OR lipstick_id IS NULL THEN
        RAISE NOTICE 'Warning: Some products not found. Please run insert_products_for_user.sql first.';
    END IF;
    
    -- Insert 6+ promotions with different time ranges and active statuses
    INSERT INTO promote_products (
        product_id,
        start_time,
        end_time,
        is_active
    ) VALUES
    -- Promotion 1: Active now - Fashion Sale (T-Shirt)
    (
        tshirt_id,
        past_7_days,  -- Started 7 days ago
        future_7_days,  -- Ends in 7 days
        true
    ),
    -- Promotion 2: Active now - Denim Week (Jeans)
    (
        jeans_id,
        now_time,  -- Started today
        future_14_days,  -- Ends in 14 days
        true
    ),
    -- Promotion 3: Active now - Winter Collection (Leather Jacket)
    (
        jacket_id,
        past_7_days,  -- Started 7 days ago
        future_30_days,  -- Ends in 30 days
        true
    ),
    -- Promotion 4: Active now - Tech Week (Headphones)
    (
        headphones_id,
        now_time,  -- Started today
        future_7_days,  -- Ends in 7 days
        true
    ),
    -- Promotion 5: Active now - Smart Devices Sale (Smart Watch)
    (
        watch_id,
        now_time,  -- Started today
        future_14_days,  -- Ends in 14 days
        true
    ),
    -- Promotion 6: Active now - Beauty Special (Lipstick Set)
    (
        lipstick_id,
        past_7_days,  -- Started 7 days ago
        future_7_days,  -- Ends in 7 days
        true
    ),
    -- Promotion 7: Future promotion - Upcoming Sale (Power Bank)
    (
        (SELECT id FROM products WHERE user_id = target_user_id AND name = 'Portable Power Bank 20000mAh' LIMIT 1),
        future_7_days,  -- Starts in 7 days
        future_30_days,  -- Ends in 30 days
        true
    ),
    -- Promotion 8: Future promotion - Fitness Month (Running Shoes)
    (
        (SELECT id FROM products WHERE user_id = target_user_id AND name = 'Professional Running Shoes' LIMIT 1),
        future_14_days,  -- Starts in 14 days
        future_30_days,  -- Ends in 30 days
        true
    )
    ON CONFLICT DO NOTHING;
    
    RAISE NOTICE 'Successfully inserted promotions for user %', target_user_id;
END $$;

-- Update product images with real promotion images from the internet
-- These are high-quality, relevant product images from Unsplash and Pexels
UPDATE products 
SET image_urls = '["https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80"]'::jsonb
WHERE user_id = '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid 
AND name = 'Classic White Cotton T-Shirt';

UPDATE products 
SET image_urls = '["https://images.unsplash.com/photo-1542272604-787c137553f3?w=800&q=80"]'::jsonb
WHERE user_id = '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid 
AND name = 'Slim Fit Denim Jeans';

UPDATE products 
SET image_urls = '["https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&q=80"]'::jsonb
WHERE user_id = '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid 
AND name = 'Leather Jacket';

UPDATE products 
SET image_urls = '["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80"]'::jsonb
WHERE user_id = '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid 
AND name = 'Wireless Bluetooth Headphones';

UPDATE products 
SET image_urls = '["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80"]'::jsonb
WHERE user_id = '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid 
AND name = 'Smart Watch Series 5';

UPDATE products 
SET image_urls = '["https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=800&q=80"]'::jsonb
WHERE user_id = '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid 
AND name = 'Matte Lipstick Set - 6 Shades';

UPDATE products 
SET image_urls = '["https://images.unsplash.com/photo-1609091839311-d5365f9ff1c0?w=800&q=80"]'::jsonb
WHERE user_id = '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid 
AND name = 'Portable Power Bank 20000mAh';

UPDATE products 
SET image_urls = '["https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80"]'::jsonb
WHERE user_id = '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid 
AND name = 'Professional Running Shoes';

-- Verify the promotions were inserted
SELECT 
    pp.id,
    pp.product_id,
    pp.start_time,
    pp.end_time,
    pp.is_active,
    pp.created_at,
    p.name as product_name,
    p.price,
    p.admin_price,
    p.image_urls,
    CASE 
        WHEN pp.start_time <= NOW() AND pp.end_time >= NOW() THEN 'Active Now'
        WHEN pp.start_time > NOW() THEN 'Upcoming'
        ELSE 'Expired'
    END as promotion_status
FROM promote_products pp
JOIN products p ON pp.product_id = p.id
WHERE p.user_id = '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid
ORDER BY pp.start_time DESC;

