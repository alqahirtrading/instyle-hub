-- Add fuzzy product search RPC for typo-tolerant matching.
-- Supports matching by product name, SKU, category name, and subcategory names.

CREATE INDEX IF NOT EXISTS idx_products_status_created_at
  ON public.products (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_name_lower
  ON public.products (lower(name));

CREATE INDEX IF NOT EXISTS idx_products_sku_lower
  ON public.products (lower(sku));

CREATE OR REPLACE FUNCTION public.search_products_fuzzy(
  p_search_term text,
  p_limit integer DEFAULT 20,
  p_is_customer boolean DEFAULT false
)
RETURNS TABLE (
  product_id uuid,
  match_score real
)
LANGUAGE sql
STABLE
SET search_path = public, extensions
AS $$
  WITH product_candidates AS (
    SELECT
      p.id AS product_id,
      p.name,
      p.sku,
      p.brand,
      p.description,
      c.name AS category_name,
      COALESCE(
        (
          SELECT string_agg(sc.name, ' ')
          FROM jsonb_array_elements_text(COALESCE(p.subcategory_ids, '[]'::jsonb)) AS sub(subcategory_id)
          JOIN public.subcategories sc ON sc.id::text = sub.subcategory_id
        ),
        ''
      ) AS subcategory_names
    FROM public.products p
    LEFT JOIN public.categories c ON c.id = p.category_id
    WHERE p.status = 'active'
      AND (
        NOT p_is_customer
        OR p.admin_price IS NOT NULL
      )
  ),
  scored_matches AS (
    SELECT
      pc.product_id,
      GREATEST(
        CASE
          WHEN lower(pc.name) LIKE '%' || lower(p_search_term) || '%' THEN 1.0
          ELSE 0.0
        END,
        CASE
          WHEN lower(COALESCE(pc.sku, '')) LIKE '%' || lower(p_search_term) || '%' THEN 0.92
          ELSE 0.0
        END,
        CASE
          WHEN lower(COALESCE(pc.brand, '')) LIKE '%' || lower(p_search_term) || '%' THEN 0.98
          ELSE 0.0
        END,
        CASE
          WHEN lower(COALESCE(pc.description, '')) LIKE '%' || lower(p_search_term) || '%' THEN 0.8
          ELSE 0.0
        END,
        CASE
          WHEN lower(COALESCE(pc.category_name, '')) LIKE '%' || lower(p_search_term) || '%' THEN 0.85
          ELSE 0.0
        END,
        CASE
          WHEN lower(pc.subcategory_names) LIKE '%' || lower(p_search_term) || '%' THEN 0.82
          ELSE 0.0
        END,
        COALESCE(similarity(lower(pc.name), lower(p_search_term)), 0.0) * 0.95,
        COALESCE(similarity(lower(COALESCE(pc.sku, '')), lower(p_search_term)), 0.0) * 0.75,
        COALESCE(similarity(lower(COALESCE(pc.category_name, '')), lower(p_search_term)), 0.0) * 0.65,
        COALESCE(similarity(lower(pc.subcategory_names), lower(p_search_term)), 0.0) * 0.6
      )::real AS match_score
    FROM product_candidates pc
  )
  SELECT
    sm.product_id,
    sm.match_score
  FROM scored_matches sm
  WHERE
    length(trim(COALESCE(p_search_term, ''))) > 0
    AND sm.match_score >= CASE
      WHEN length(trim(p_search_term)) <= 3 THEN 0.2
      ELSE 0.3
    END
  ORDER BY sm.match_score DESC, sm.product_id
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 5000);
$$;
