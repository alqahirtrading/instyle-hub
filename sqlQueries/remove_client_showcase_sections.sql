-- Remove client showcase homepage sections after review.
-- Mega Sale is deactivated (not deleted) so it can be re-enabled later.

DELETE FROM homepage_section_products
WHERE homepage_section_id IN (
  SELECT id FROM homepage_sections
  WHERE title IN (
    'Supermall · 60-Minute Delivery',
    'Amul',
    'Bestsellers for you',
    'Flash Deals'
  )
);

DELETE FROM homepage_section_merchants
WHERE homepage_section_id IN (
  SELECT id FROM homepage_sections
  WHERE title IN (
    'Supermall · 60-Minute Delivery',
    'Amul',
    'Bestsellers for you',
    'Flash Deals'
  )
);

DELETE FROM homepage_section_categories
WHERE homepage_section_id IN (
  SELECT id FROM homepage_sections
  WHERE title IN (
    'Supermall · 60-Minute Delivery',
    'Amul',
    'Bestsellers for you',
    'Flash Deals'
  )
);

DELETE FROM homepage_sections
WHERE title IN (
  'Supermall · 60-Minute Delivery',
  'Amul',
  'Bestsellers for you',
  'Flash Deals'
);

UPDATE homepage_sections
SET
  is_active = false,
  placement_after = 'end_of_feed',
  updated_at = NOW()
WHERE title = 'Mega Sale' AND section_type = 'timed_sale';

SELECT title, section_type, is_active, placement_after
FROM homepage_sections
WHERE title IN (
  'Supermall · 60-Minute Delivery',
  'Amul',
  'Bestsellers for you',
  'Flash Deals',
  'Mega Sale'
);
