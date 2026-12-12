-- Add benefits bullets to urgent delivery plans (home cards / admin form).
ALTER TABLE urgent_delivery
  ADD COLUMN IF NOT EXISTS benefits TEXT[] DEFAULT '{}';

COMMENT ON COLUMN urgent_delivery.benefits IS 'Short benefit lines for the plan (e.g. Priority packing)';
