-- Optional: sample Timed Sale section for testing (run manually in Supabase SQL editor).
WITH new_section AS (
  INSERT INTO homepage_sections (
    title,
    section_type,
    position,
    start_time,
    end_time,
    is_active,
    background_color
  )
  VALUES (
    'Mega Sale',
    'timed_sale',
    2,
    NOW() - INTERVAL '1 hour',
    NOW() + INTERVAL '4 hours',
    true,
    '#C5E8F5'
  )
  RETURNING id
)
INSERT INTO homepage_section_products (homepage_section_id, product_id)
SELECT new_section.id, p.id
FROM new_section
CROSS JOIN (
  SELECT id FROM products
  WHERE status = 'active' AND admin_price IS NOT NULL
  LIMIT 4
) p;
