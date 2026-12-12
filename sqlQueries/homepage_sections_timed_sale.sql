-- Allow timed_sale section type on homepage_sections.
ALTER TABLE homepage_sections
  DROP CONSTRAINT IF EXISTS homepage_sections_section_type_check;

ALTER TABLE homepage_sections
  ADD CONSTRAINT homepage_sections_section_type_check
  CHECK (section_type IN ('simple', 'banner', 'special', 'timed_sale'));
