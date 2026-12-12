-- Client homepage showcase: one polished section per type, spread via placement_after.
-- Safe to re-run (skips inserts when title + section_type already exist).
-- Existing end_of_feed sections are untouched.

-- ---------------------------------------------------------------------------
-- 1. Banner: Supermall · 60-Minute Delivery (after main carousel)
-- ---------------------------------------------------------------------------
WITH new_banner AS (
  INSERT INTO homepage_sections (
    title,
    section_type,
    position,
    placement_after,
    start_time,
    end_time,
    is_active,
    banner_images
  )
  SELECT
    'Supermall · 60-Minute Delivery',
    'banner',
    0,
    'after_main_banner',
    NOW() - INTERVAL '1 hour',
    NOW() + INTERVAL '30 days',
    true,
    '[
      "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=1200&h=600&fit=crop",
      "https://images.unsplash.com/photo-1607082349566-187342175e2f?w=1200&h=600&fit=crop",
      "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=1200&h=600&fit=crop"
    ]'::jsonb
  WHERE NOT EXISTS (
    SELECT 1 FROM homepage_sections
    WHERE title = 'Supermall · 60-Minute Delivery' AND section_type = 'banner'
  )
  RETURNING id
)
SELECT id FROM new_banner;

-- ---------------------------------------------------------------------------
-- 2. Simple: Amul (after stacked promo ads)
-- ---------------------------------------------------------------------------
WITH new_simple_amul AS (
  INSERT INTO homepage_sections (
    title,
    section_type,
    position,
    placement_after,
    start_time,
    end_time,
    is_active
  )
  SELECT
    'Amul',
    'simple',
    0,
    'after_stacked_ads',
    NOW() - INTERVAL '1 hour',
    NOW() + INTERVAL '30 days',
    true
  WHERE NOT EXISTS (
    SELECT 1 FROM homepage_sections
    WHERE title = 'Amul' AND section_type = 'simple'
  )
  RETURNING id
)
INSERT INTO homepage_section_products (homepage_section_id, product_id)
SELECT new_simple_amul.id, p.id
FROM new_simple_amul
CROSS JOIN (
  SELECT id FROM products
  WHERE status = 'active' AND admin_price IS NOT NULL
  ORDER BY created_at DESC
  LIMIT 6
) p
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Simple: Bestsellers for you (same anchor, position 1)
-- ---------------------------------------------------------------------------
WITH new_simple_bestsellers AS (
  INSERT INTO homepage_sections (
    title,
    section_type,
    position,
    placement_after,
    start_time,
    end_time,
    is_active
  )
  SELECT
    'Bestsellers for you',
    'simple',
    1,
    'after_stacked_ads',
    NOW() - INTERVAL '1 hour',
    NOW() + INTERVAL '30 days',
    true
  WHERE NOT EXISTS (
    SELECT 1 FROM homepage_sections
    WHERE title = 'Bestsellers for you' AND section_type = 'simple'
  )
  RETURNING id
)
INSERT INTO homepage_section_products (homepage_section_id, product_id)
SELECT new_simple_bestsellers.id, p.id
FROM new_simple_bestsellers
CROSS JOIN (
  SELECT id FROM products
  WHERE status = 'active' AND admin_price IS NOT NULL
  ORDER BY created_at DESC
  LIMIT 6 OFFSET 6
) p
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. Special: Flash Deals (after In the spotlight)
-- ---------------------------------------------------------------------------
WITH new_special AS (
  INSERT INTO homepage_sections (
    title,
    section_type,
    position,
    placement_after,
    start_time,
    end_time,
    is_active,
    background_color
  )
  SELECT
    'Flash Deals',
    'special',
    0,
    'after_spotlight',
    NOW() - INTERVAL '1 hour',
    NOW() + INTERVAL '6 hours',
    true,
    '#C5E8F5'
  WHERE NOT EXISTS (
    SELECT 1 FROM homepage_sections
    WHERE title = 'Flash Deals' AND section_type = 'special'
  )
  RETURNING id
)
INSERT INTO homepage_section_products (homepage_section_id, product_id)
SELECT new_special.id, p.id
FROM new_special
CROSS JOIN (
  SELECT id FROM products
  WHERE status = 'active' AND admin_price IS NOT NULL
  ORDER BY created_at DESC
  LIMIT 6 OFFSET 12
) p
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 5. Timed Sale: Mega Sale (reactivate existing row or insert if missing)
-- ---------------------------------------------------------------------------
UPDATE homepage_sections
SET
  is_active = true,
  placement_after = 'after_promo_offers',
  position = 0,
  start_time = NOW() - INTERVAL '1 hour',
  end_time = NOW() + INTERVAL '6 hours',
  background_color = '#C5E8F5',
  updated_at = NOW()
WHERE title = 'Mega Sale' AND section_type = 'timed_sale';

WITH mega_sale AS (
  SELECT id FROM homepage_sections
  WHERE title = 'Mega Sale' AND section_type = 'timed_sale'
  LIMIT 1
),
need_products AS (
  SELECT ms.id
  FROM mega_sale ms
  WHERE NOT EXISTS (
    SELECT 1 FROM homepage_section_products hsp
    WHERE hsp.homepage_section_id = ms.id
  )
)
INSERT INTO homepage_section_products (homepage_section_id, product_id)
SELECT need_products.id, p.id
FROM need_products
CROSS JOIN (
  SELECT id FROM products
  WHERE status = 'active' AND admin_price IS NOT NULL
  ORDER BY created_at DESC
  LIMIT 6 OFFSET 18
) p
ON CONFLICT DO NOTHING;

-- Fallback: create Mega Sale if it was deleted
WITH new_mega AS (
  INSERT INTO homepage_sections (
    title,
    section_type,
    position,
    placement_after,
    start_time,
    end_time,
    is_active,
    background_color
  )
  SELECT
    'Mega Sale',
    'timed_sale',
    0,
    'after_promo_offers',
    NOW() - INTERVAL '1 hour',
    NOW() + INTERVAL '6 hours',
    true,
    '#C5E8F5'
  WHERE NOT EXISTS (
    SELECT 1 FROM homepage_sections
    WHERE title = 'Mega Sale' AND section_type = 'timed_sale'
  )
  RETURNING id
)
INSERT INTO homepage_section_products (homepage_section_id, product_id)
SELECT new_mega.id, p.id
FROM new_mega
CROSS JOIN (
  SELECT id FROM products
  WHERE status = 'active' AND admin_price IS NOT NULL
  ORDER BY created_at DESC
  LIMIT 6 OFFSET 18
) p
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- Verify showcase sections
-- ---------------------------------------------------------------------------
SELECT
  title,
  section_type,
  position,
  placement_after,
  is_active,
  start_time,
  end_time,
  background_color,
  CASE
    WHEN section_type = 'banner' THEN jsonb_array_length(COALESCE(banner_images, '[]'::jsonb))
    ELSE NULL
  END AS banner_image_count
FROM homepage_sections
WHERE title IN (
  'Supermall · 60-Minute Delivery',
  'Amul',
  'Bestsellers for you',
  'Flash Deals',
  'Mega Sale'
)
ORDER BY
  CASE placement_after
    WHEN 'after_main_banner' THEN 1
    WHEN 'after_stacked_ads' THEN 2
    WHEN 'after_spotlight' THEN 3
    WHEN 'after_promo_offers' THEN 4
    ELSE 5
  END,
  position;
