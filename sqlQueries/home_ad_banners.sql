-- Homepage ad banners (top strip + stacked promo ads on mobile home screen).
CREATE TABLE IF NOT EXISTS home_ad_banners (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title TEXT NOT NULL,
    image TEXT NOT NULL,
    placement TEXT NOT NULL CHECK (placement IN ('top_strip', 'stacked_promo')),
    position INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    show_ad_badge BOOLEAN DEFAULT false,
    link_type VARCHAR(50) DEFAULT 'none' CHECK (
        link_type IN ('none', 'category', 'product', 'subcategory', 'external')
    ),
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL,
    category_name TEXT,
    product_name TEXT,
    subcategory_name TEXT,
    external_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT home_ad_banners_valid_time_range CHECK (end_time > start_time),
    CONSTRAINT home_ad_banners_link_matches_fk CHECK (
        (link_type = 'none')
        OR (link_type = 'external' AND external_url IS NOT NULL AND external_url <> '')
        OR (link_type = 'category' AND category_id IS NOT NULL)
        OR (link_type = 'product' AND product_id IS NOT NULL)
        OR (link_type = 'subcategory' AND subcategory_id IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_home_ad_banners_placement ON home_ad_banners(placement);
CREATE INDEX IF NOT EXISTS idx_home_ad_banners_position ON home_ad_banners(placement, position);
CREATE INDEX IF NOT EXISTS idx_home_ad_banners_is_active ON home_ad_banners(is_active);
CREATE INDEX IF NOT EXISTS idx_home_ad_banners_active_window ON home_ad_banners(is_active, start_time, end_time);

CREATE OR REPLACE FUNCTION update_home_ad_banners_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_home_ad_banners_updated_at ON home_ad_banners;
CREATE TRIGGER update_home_ad_banners_updated_at
    BEFORE UPDATE ON home_ad_banners
    FOR EACH ROW
    EXECUTE FUNCTION update_home_ad_banners_updated_at_column();

ALTER TABLE home_ad_banners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Home ad banners are viewable by everyone" ON home_ad_banners;
CREATE POLICY "Home ad banners are viewable by everyone" ON home_ad_banners
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Home ad banners can be created by authenticated users" ON home_ad_banners;
CREATE POLICY "Home ad banners can be created by authenticated users" ON home_ad_banners
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Home ad banners can be updated by authenticated users" ON home_ad_banners;
CREATE POLICY "Home ad banners can be updated by authenticated users" ON home_ad_banners
    FOR UPDATE USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Home ad banners can be deleted by authenticated users" ON home_ad_banners;
CREATE POLICY "Home ad banners can be deleted by authenticated users" ON home_ad_banners
    FOR DELETE USING (auth.role() = 'authenticated');
