-- Create homepage_section_subcategories table (optional subcategory filter per category)
CREATE TABLE IF NOT EXISTS homepage_section_subcategories (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    homepage_section_id UUID NOT NULL REFERENCES homepage_sections(id) ON DELETE CASCADE,
    subcategory_id UUID NOT NULL REFERENCES subcategories(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_homepage_section_subcategory UNIQUE(homepage_section_id, subcategory_id)
);

CREATE INDEX IF NOT EXISTS idx_homepage_section_subcategories_section_id
  ON homepage_section_subcategories(homepage_section_id);
CREATE INDEX IF NOT EXISTS idx_homepage_section_subcategories_subcategory_id
  ON homepage_section_subcategories(subcategory_id);

ALTER TABLE homepage_section_subcategories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Homepage section subcategories are viewable by everyone"
  ON homepage_section_subcategories;
CREATE POLICY "Homepage section subcategories are viewable by everyone"
  ON homepage_section_subcategories
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Homepage section subcategories can be created by authenticated users"
  ON homepage_section_subcategories;
CREATE POLICY "Homepage section subcategories can be created by authenticated users"
  ON homepage_section_subcategories
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Homepage section subcategories can be deleted by authenticated users"
  ON homepage_section_subcategories;
CREATE POLICY "Homepage section subcategories can be deleted by authenticated users"
  ON homepage_section_subcategories
  FOR DELETE USING (auth.role() = 'authenticated');
