-- Per-PIN product lists for urgent delivery plans.
-- Plan-level products/merchants/categories remain "all PIN codes on this plan".
-- Rows here add products that only appear for a specific pincode.

CREATE TABLE IF NOT EXISTS public.urgent_delivery_pincode_products (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  urgent_delivery_id uuid NOT NULL REFERENCES public.urgent_delivery(id) ON DELETE CASCADE,
  pincode character varying(20) NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT unique_urgent_delivery_pincode_product
    UNIQUE (urgent_delivery_id, pincode, product_id)
);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_pincode_products_delivery_id
  ON public.urgent_delivery_pincode_products (urgent_delivery_id);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_pincode_products_pincode
  ON public.urgent_delivery_pincode_products (urgent_delivery_id, pincode);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_pincode_products_product_id
  ON public.urgent_delivery_pincode_products (product_id);

ALTER TABLE public.urgent_delivery_pincode_products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Urgent delivery pincode products are viewable by everyone"
  ON public.urgent_delivery_pincode_products;
CREATE POLICY "Urgent delivery pincode products are viewable by everyone"
  ON public.urgent_delivery_pincode_products
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Urgent delivery pincode products can be created by authenticated users"
  ON public.urgent_delivery_pincode_products;
CREATE POLICY "Urgent delivery pincode products can be created by authenticated users"
  ON public.urgent_delivery_pincode_products
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Urgent delivery pincode products can be deleted by authenticated users"
  ON public.urgent_delivery_pincode_products;
CREATE POLICY "Urgent delivery pincode products can be deleted by authenticated users"
  ON public.urgent_delivery_pincode_products
  FOR DELETE USING (auth.role() = 'authenticated');
