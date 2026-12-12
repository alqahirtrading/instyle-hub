-- Add placement_after column for full-page homepage section positioning.
-- Run in Supabase SQL editor on the target project.

ALTER TABLE homepage_sections
  ADD COLUMN IF NOT EXISTS placement_after TEXT NOT NULL DEFAULT 'end_of_feed';

CREATE INDEX IF NOT EXISTS idx_homepage_sections_placement_after
  ON homepage_sections (placement_after);

-- Ensure existing rows have the default (no-op if column was just added with DEFAULT).
UPDATE homepage_sections
SET placement_after = 'end_of_feed'
WHERE placement_after IS NULL OR placement_after = '';
