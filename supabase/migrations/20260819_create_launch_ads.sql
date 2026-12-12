-- Full-screen launch ads shown after app splash (one active image at a time).
CREATE TABLE IF NOT EXISTS launch_ads (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    image TEXT NOT NULL,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    link_type VARCHAR(50) NOT NULL CHECK (
        link_type IN ('category', 'product', 'subcategory', 'homepage_section')
    ),
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL,
    homepage_section_id UUID REFERENCES homepage_sections(id) ON DELETE SET NULL,
    category_name TEXT,
    product_name TEXT,
    subcategory_name TEXT,
    homepage_section_name TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT launch_ads_valid_time_range CHECK (end_time > start_time),
    CONSTRAINT launch_ads_one_destination CHECK (
        (
            (CASE WHEN category_id IS NOT NULL THEN 1 ELSE 0 END)
            + (CASE WHEN product_id IS NOT NULL THEN 1 ELSE 0 END)
            + (CASE WHEN subcategory_id IS NOT NULL THEN 1 ELSE 0 END)
            + (CASE WHEN homepage_section_id IS NOT NULL THEN 1 ELSE 0 END)
        ) = 1
    ),
    CONSTRAINT launch_ads_link_type_matches_fk CHECK (
        (link_type = 'category' AND category_id IS NOT NULL)
        OR (link_type = 'product' AND product_id IS NOT NULL)
        OR (link_type = 'subcategory' AND subcategory_id IS NOT NULL)
        OR (link_type = 'homepage_section' AND homepage_section_id IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_launch_ads_start_time ON launch_ads(start_time);
CREATE INDEX IF NOT EXISTS idx_launch_ads_end_time ON launch_ads(end_time);
CREATE INDEX IF NOT EXISTS idx_launch_ads_is_active ON launch_ads(is_active);
CREATE INDEX IF NOT EXISTS idx_launch_ads_active_window ON launch_ads(is_active, start_time, end_time);

CREATE OR REPLACE FUNCTION update_launch_ads_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_launch_ads_updated_at ON launch_ads;
CREATE TRIGGER update_launch_ads_updated_at
    BEFORE UPDATE ON launch_ads
    FOR EACH ROW
    EXECUTE FUNCTION update_launch_ads_updated_at_column();

ALTER TABLE launch_ads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Launch ads are viewable by everyone" ON launch_ads;
CREATE POLICY "Launch ads are viewable by everyone" ON launch_ads
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Launch ads can be created by authenticated users" ON launch_ads;
CREATE POLICY "Launch ads can be created by authenticated users" ON launch_ads
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Launch ads can be updated by authenticated users" ON launch_ads;
CREATE POLICY "Launch ads can be updated by authenticated users" ON launch_ads
    FOR UPDATE USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Launch ads can be deleted by authenticated users" ON launch_ads;
CREATE POLICY "Launch ads can be deleted by authenticated users" ON launch_ads
    FOR DELETE USING (auth.role() = 'authenticated');

-- Optional later: btree_gist + EXCLUDE USING gist (tstzrange(start_time, end_time, '[]') WITH &&)
-- WHERE (is_active) to enforce non-overlapping active windows in Postgres.
-- Admin currently rejects overlapping active ads on save.
