-- Migration: Allow weight to store text (e.g. ranges like "100 - 150")
-- Run this migration when updating the app to support text/ranges in the Weight field.
-- Existing numeric values are preserved (e.g. 100.50 becomes "100.50").
-- Drops and recreates order_items_with_details because it depends on product_weight.

-- Drop view that depends on order_items.product_weight (required before altering column type)
DROP VIEW IF EXISTS public.order_items_with_details;

-- products.weight: DECIMAL(8,2) -> TEXT
ALTER TABLE products
  ALTER COLUMN weight TYPE TEXT USING weight::TEXT;

-- order_items.product_weight: DECIMAL(8,2) -> TEXT (so order detail/track order can show ranges)
ALTER TABLE order_items
  ALTER COLUMN product_weight TYPE TEXT USING product_weight::TEXT;

-- Recreate view (same definition as in enhance_order_items_with_product_details.sql)
CREATE OR REPLACE VIEW public.order_items_with_details AS
SELECT
    oi.id,
    oi.order_id,
    oi.product_id,
    oi.product_name,
    oi.product_description,
    oi.product_price,
    oi.quantity,
    oi.total_price,
    oi.product_image_urls,
    oi.product_category_name,
    oi.product_brand,
    oi.product_model,
    oi.product_material,
    oi.product_weight,
    oi.product_weight_unit,
    oi.product_dimensions,
    oi.product_specifications,
    oi.product_care_instructions,
    oi.product_warranty_period,
    oi.product_warranty_description,
    oi.product_condition,
    oi.product_expiry_date,
    oi.selected_size,
    oi.selected_color,
    oi.selected_variant,
    oi.item_status,
    oi.item_notes,
    oi.return_reason,
    oi.return_date,
    oi.created_at,
    oi.updated_at,
    o.order_number,
    o.status AS order_status,
    o.payment_method,
    o.payment_status,
    o.total_amount AS order_total,
    o.created_at AS order_created_at,
    o.user_id,
    ua.name AS delivery_address_name,
    ua.full_address AS delivery_address_full,
    ua.phone AS delivery_phone
FROM order_items oi
JOIN orders o ON oi.order_id = o.id
LEFT JOIN user_addresses ua ON o.delivery_address_id = ua.id;

-- Restore security invoker if you use it (matches 20260212_fix_supabase_security_lints.sql)
ALTER VIEW public.order_items_with_details SET (security_invoker = true);
