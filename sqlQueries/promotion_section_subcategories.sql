-- Create promotion_section_subcategories table (optional subcategory filter per category)
CREATE TABLE IF NOT EXISTS promotion_section_subcategories (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    promotion_section_id UUID NOT NULL REFERENCES promotion_sections(id) ON DELETE CASCADE,
    subcategory_id UUID NOT NULL REFERENCES subcategories(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_section_subcategory UNIQUE(promotion_section_id, subcategory_id)
);

CREATE INDEX IF NOT EXISTS idx_promotion_section_subcategories_section_id ON promotion_section_subcategories(promotion_section_id);
CREATE INDEX IF NOT EXISTS idx_promotion_section_subcategories_subcategory_id ON promotion_section_subcategories(subcategory_id);

-- Enable Row Level Security (RLS) for promotion_section_subcategories
ALTER TABLE promotion_section_subcategories ENABLE ROW LEVEL SECURITY;

-- Create policies for promotion_section_subcategories (consistent with other promotion junction tables)
CREATE POLICY "Promotion section subcategories are viewable by everyone" ON promotion_section_subcategories
    FOR SELECT USING (true);

CREATE POLICY "Promotion section subcategories can be created by authenticated users" ON promotion_section_subcategories
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Promotion section subcategories can be deleted by authenticated users" ON promotion_section_subcategories
    FOR DELETE USING (auth.role() = 'authenticated');
