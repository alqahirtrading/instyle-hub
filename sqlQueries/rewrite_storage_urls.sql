-- Rewrite media URLs from OLD host → NEW host.
-- Run ONLY after Storage objects are copied to qtblgcipsbemiichpvjq.
-- Old: https://zcfdficqeguqkkqvhxps.supabase.co
-- New: https://qtblgcipsbemiichpvjq.supabase.co

DO $$
DECLARE
  old_host text := 'https://zcfdficqeguqkkqvhxps.supabase.co';
  new_host text := 'https://qtblgcipsbemiichpvjq.supabase.co';
BEGIN
  -- jsonb columns
  UPDATE products
  SET image_urls = replace(image_urls::text, old_host, new_host)::jsonb
  WHERE image_urls::text LIKE '%' || replace(old_host, 'https://', '') || '%';

  UPDATE products
  SET video_urls = replace(video_urls::text, old_host, new_host)::jsonb
  WHERE video_urls IS NOT NULL
    AND video_urls::text LIKE '%' || replace(old_host, 'https://', '') || '%';

  UPDATE homepage_sections
  SET banner_images = replace(banner_images::text, old_host, new_host)::jsonb
  WHERE banner_images IS NOT NULL
    AND banner_images::text LIKE '%' || replace(old_host, 'https://', '') || '%';

  UPDATE order_items
  SET product_image_urls = replace(product_image_urls::text, old_host, new_host)::jsonb
  WHERE product_image_urls IS NOT NULL
    AND product_image_urls::text LIKE '%' || replace(old_host, 'https://', '') || '%';

  -- text columns
  UPDATE products
  SET size_chart_image = replace(size_chart_image, old_host, new_host)
  WHERE size_chart_image LIKE old_host || '%';

  UPDATE banners
  SET image = replace(image, old_host, new_host)
  WHERE image LIKE old_host || '%';

  UPDATE categories
  SET image = replace(image, old_host, new_host)
  WHERE image LIKE old_host || '%';

  UPDATE homepage_sections
  SET image = replace(image, old_host, new_host)
  WHERE image LIKE old_host || '%';

  UPDATE homepage_sections
  SET background_image = replace(background_image, old_host, new_host)
  WHERE background_image LIKE old_host || '%';

  UPDATE launch_ads
  SET image = replace(image, old_host, new_host)
  WHERE image LIKE old_host || '%';

  UPDATE promotion_sections
  SET image = replace(image, old_host, new_host)
  WHERE image LIKE old_host || '%';

  UPDATE urgent_delivery
  SET image = replace(image, old_host, new_host)
  WHERE image LIKE old_host || '%';

  UPDATE notifications
  SET image_url = replace(image_url, old_host, new_host)
  WHERE image_url LIKE old_host || '%';

  UPDATE users
  SET profile_image = replace(profile_image, old_host, new_host)
  WHERE profile_image LIKE old_host || '%';

  -- text[] columns
  UPDATE reviews
  SET images = ARRAY(
    SELECT replace(x, old_host, new_host)
    FROM unnest(images) AS x
  )
  WHERE images IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM unnest(images) AS x WHERE x LIKE old_host || '%'
    );

  UPDATE refund_requests
  SET image_urls = ARRAY(
    SELECT replace(x, old_host, new_host)
    FROM unnest(image_urls) AS x
  )
  WHERE image_urls IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM unnest(image_urls) AS x WHERE x LIKE old_host || '%'
    );
END $$;

-- Spot-check remaining old host references in key tables
SELECT 'products.image_urls' AS col, count(*) AS still_old
FROM products WHERE image_urls::text LIKE '%zcfdficqeguqkkqvhxps%'
UNION ALL
SELECT 'banners.image', count(*) FROM banners WHERE image LIKE '%zcfdficqeguqkkqvhxps%'
UNION ALL
SELECT 'categories.image', count(*) FROM categories WHERE image LIKE '%zcfdficqeguqkkqvhxps%'
UNION ALL
SELECT 'homepage_sections', count(*) FROM homepage_sections
WHERE coalesce(image,'') LIKE '%zcfdficqeguqkkqvhxps%'
   OR coalesce(background_image,'') LIKE '%zcfdficqeguqkkqvhxps%'
   OR coalesce(banner_images::text,'') LIKE '%zcfdficqeguqkkqvhxps%';
