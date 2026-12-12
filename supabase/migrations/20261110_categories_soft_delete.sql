-- Soft-delete support for categories and subcategories.
-- Keep rows so product / section FKs remain valid; hide deleted rows from UI.

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';

ALTER TABLE public.subcategories
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'categories_status_check'
      AND conrelid = 'public.categories'::regclass
  ) THEN
    ALTER TABLE public.categories
      ADD CONSTRAINT categories_status_check
      CHECK (status = ANY (ARRAY['active'::text, 'deleted'::text]));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'subcategories_status_check'
      AND conrelid = 'public.subcategories'::regclass
  ) THEN
    ALTER TABLE public.subcategories
      ADD CONSTRAINT subcategories_status_check
      CHECK (status = ANY (ARRAY['active'::text, 'deleted'::text]));
  END IF;
END $$;

UPDATE public.categories
SET status = 'active'
WHERE status IS NULL OR status = '';

UPDATE public.subcategories
SET status = 'active'
WHERE status IS NULL OR status = '';

CREATE INDEX IF NOT EXISTS idx_categories_status
  ON public.categories (status);

CREATE INDEX IF NOT EXISTS idx_subcategories_status
  ON public.subcategories (status);
