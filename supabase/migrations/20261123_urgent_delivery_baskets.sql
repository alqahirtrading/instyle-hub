-- Urgent delivery baskets.
-- Run this in the Supabase SQL editor. Safe to run more than once.
--
-- A plan keeps one fee, schedule, and images.
-- Each basket has its own pincodes, area products, merchants, and categories.
-- Merchants and categories apply only to the basket they were selected on.
-- Existing plan-level selections are copied onto "{title} 1".
-- PIN-specific products stay in urgent_delivery_pincode_products so they
-- do not spread to every pincode on that basket.

CREATE TABLE IF NOT EXISTS public.urgent_delivery_baskets (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  urgent_delivery_id uuid NOT NULL REFERENCES public.urgent_delivery(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  pincodes character varying[] NOT NULL DEFAULT '{}',
  pincode_input text,
  created_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_baskets_delivery_id
  ON public.urgent_delivery_baskets (urgent_delivery_id, sort_order);

ALTER TABLE public.urgent_delivery_products
  ADD COLUMN IF NOT EXISTS basket_id uuid REFERENCES public.urgent_delivery_baskets(id) ON DELETE CASCADE;

ALTER TABLE public.urgent_delivery_merchants
  ADD COLUMN IF NOT EXISTS basket_id uuid REFERENCES public.urgent_delivery_baskets(id) ON DELETE CASCADE;

ALTER TABLE public.urgent_delivery_categories
  ADD COLUMN IF NOT EXISTS basket_id uuid REFERENCES public.urgent_delivery_baskets(id) ON DELETE CASCADE;

ALTER TABLE public.urgent_delivery_subcategories
  ADD COLUMN IF NOT EXISTS basket_id uuid REFERENCES public.urgent_delivery_baskets(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_products_basket_id
  ON public.urgent_delivery_products (basket_id);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_merchants_basket_id
  ON public.urgent_delivery_merchants (basket_id);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_categories_basket_id
  ON public.urgent_delivery_categories (basket_id);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_subcategories_basket_id
  ON public.urgent_delivery_subcategories (basket_id);

-- One product can now belong to more than one basket on the same plan.
ALTER TABLE public.urgent_delivery_products
  DROP CONSTRAINT IF EXISTS unique_urgent_delivery_product;
DROP INDEX IF EXISTS unique_urgent_delivery_product_legacy;
CREATE UNIQUE INDEX IF NOT EXISTS unique_urgent_delivery_product_legacy
  ON public.urgent_delivery_products (urgent_delivery_id, product_id)
  WHERE basket_id IS NULL;
DROP INDEX IF EXISTS unique_urgent_delivery_product_basket;
CREATE UNIQUE INDEX IF NOT EXISTS unique_urgent_delivery_product_basket
  ON public.urgent_delivery_products (basket_id, product_id)
  WHERE basket_id IS NOT NULL;

ALTER TABLE public.urgent_delivery_merchants
  DROP CONSTRAINT IF EXISTS unique_urgent_delivery_merchant;
DROP INDEX IF EXISTS unique_urgent_delivery_merchant_legacy;
CREATE UNIQUE INDEX IF NOT EXISTS unique_urgent_delivery_merchant_legacy
  ON public.urgent_delivery_merchants (urgent_delivery_id, merchant_id)
  WHERE basket_id IS NULL;
DROP INDEX IF EXISTS unique_urgent_delivery_merchant_basket;
CREATE UNIQUE INDEX IF NOT EXISTS unique_urgent_delivery_merchant_basket
  ON public.urgent_delivery_merchants (basket_id, merchant_id)
  WHERE basket_id IS NOT NULL;

ALTER TABLE public.urgent_delivery_categories
  DROP CONSTRAINT IF EXISTS unique_urgent_delivery_category;
DROP INDEX IF EXISTS unique_urgent_delivery_category_legacy;
CREATE UNIQUE INDEX IF NOT EXISTS unique_urgent_delivery_category_legacy
  ON public.urgent_delivery_categories (urgent_delivery_id, category_id)
  WHERE basket_id IS NULL;
DROP INDEX IF EXISTS unique_urgent_delivery_category_basket;
CREATE UNIQUE INDEX IF NOT EXISTS unique_urgent_delivery_category_basket
  ON public.urgent_delivery_categories (basket_id, category_id)
  WHERE basket_id IS NOT NULL;

ALTER TABLE public.urgent_delivery_subcategories
  DROP CONSTRAINT IF EXISTS unique_urgent_delivery_subcategory;
DROP INDEX IF EXISTS unique_urgent_delivery_subcategory_legacy;
CREATE UNIQUE INDEX IF NOT EXISTS unique_urgent_delivery_subcategory_legacy
  ON public.urgent_delivery_subcategories (urgent_delivery_id, subcategory_id)
  WHERE basket_id IS NULL;
DROP INDEX IF EXISTS unique_urgent_delivery_subcategory_basket;
CREATE UNIQUE INDEX IF NOT EXISTS unique_urgent_delivery_subcategory_basket
  ON public.urgent_delivery_subcategories (basket_id, subcategory_id)
  WHERE basket_id IS NOT NULL;

INSERT INTO public.urgent_delivery_baskets (
  urgent_delivery_id,
  name,
  sort_order,
  pincodes,
  pincode_input
)
SELECT
  plan.id,
  trim(plan.title) || ' 1',
  0,
  COALESCE(plan.pincodes, '{}'),
  NULLIF(array_to_string(COALESCE(plan.pincodes, '{}'), ', '), '')
FROM public.urgent_delivery plan
WHERE NOT EXISTS (
  SELECT 1
  FROM public.urgent_delivery_baskets basket
  WHERE basket.urgent_delivery_id = plan.id
);

UPDATE public.urgent_delivery_products product
SET basket_id = basket.id
FROM public.urgent_delivery_baskets basket
WHERE product.urgent_delivery_id = basket.urgent_delivery_id
  AND product.basket_id IS NULL
  AND basket.sort_order = 0;

UPDATE public.urgent_delivery_merchants merchant
SET basket_id = basket.id
FROM public.urgent_delivery_baskets basket
WHERE merchant.urgent_delivery_id = basket.urgent_delivery_id
  AND merchant.basket_id IS NULL
  AND basket.sort_order = 0;

UPDATE public.urgent_delivery_categories category
SET basket_id = basket.id
FROM public.urgent_delivery_baskets basket
WHERE category.urgent_delivery_id = basket.urgent_delivery_id
  AND category.basket_id IS NULL
  AND basket.sort_order = 0;

UPDATE public.urgent_delivery_subcategories subcategory
SET basket_id = basket.id
FROM public.urgent_delivery_baskets basket
WHERE subcategory.urgent_delivery_id = basket.urgent_delivery_id
  AND subcategory.basket_id IS NULL
  AND basket.sort_order = 0;

ALTER TABLE public.urgent_delivery_baskets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Urgent delivery baskets are viewable by everyone"
  ON public.urgent_delivery_baskets;
CREATE POLICY "Urgent delivery baskets are viewable by everyone"
  ON public.urgent_delivery_baskets
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Urgent delivery baskets can be created by authenticated users"
  ON public.urgent_delivery_baskets;
CREATE POLICY "Urgent delivery baskets can be created by authenticated users"
  ON public.urgent_delivery_baskets
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Urgent delivery baskets can be updated by authenticated users"
  ON public.urgent_delivery_baskets;
CREATE POLICY "Urgent delivery baskets can be updated by authenticated users"
  ON public.urgent_delivery_baskets
  FOR UPDATE USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Urgent delivery baskets can be deleted by authenticated users"
  ON public.urgent_delivery_baskets;
CREATE POLICY "Urgent delivery baskets can be deleted by authenticated users"
  ON public.urgent_delivery_baskets
  FOR DELETE USING (auth.role() = 'authenticated');

COMMENT ON TABLE public.urgent_delivery_baskets IS
  'Pincode areas inside one urgent delivery plan. Product, merchant, and category selections belong to one basket.';
COMMENT ON COLUMN public.urgent_delivery_baskets.pincode_input IS
  'Original comma-separated pincodes and hyphen ranges entered in admin.';
