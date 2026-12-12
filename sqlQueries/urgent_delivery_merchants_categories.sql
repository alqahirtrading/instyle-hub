-- Junction tables for merchant/category/subcategory-based product selection on urgent delivery plans

CREATE TABLE IF NOT EXISTS urgent_delivery_merchants (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    urgent_delivery_id UUID NOT NULL REFERENCES urgent_delivery(id) ON DELETE CASCADE,
    merchant_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_urgent_delivery_merchant UNIQUE(urgent_delivery_id, merchant_id)
);

CREATE TABLE IF NOT EXISTS urgent_delivery_categories (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    urgent_delivery_id UUID NOT NULL REFERENCES urgent_delivery(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_urgent_delivery_category UNIQUE(urgent_delivery_id, category_id)
);

CREATE TABLE IF NOT EXISTS urgent_delivery_subcategories (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    urgent_delivery_id UUID NOT NULL REFERENCES urgent_delivery(id) ON DELETE CASCADE,
    subcategory_id UUID NOT NULL REFERENCES subcategories(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_urgent_delivery_subcategory UNIQUE(urgent_delivery_id, subcategory_id)
);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_merchants_delivery_id ON urgent_delivery_merchants(urgent_delivery_id);
CREATE INDEX IF NOT EXISTS idx_urgent_delivery_merchants_merchant_id ON urgent_delivery_merchants(merchant_id);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_categories_delivery_id ON urgent_delivery_categories(urgent_delivery_id);
CREATE INDEX IF NOT EXISTS idx_urgent_delivery_categories_category_id ON urgent_delivery_categories(category_id);

CREATE INDEX IF NOT EXISTS idx_urgent_delivery_subcategories_delivery_id ON urgent_delivery_subcategories(urgent_delivery_id);
CREATE INDEX IF NOT EXISTS idx_urgent_delivery_subcategories_subcategory_id ON urgent_delivery_subcategories(subcategory_id);

ALTER TABLE urgent_delivery_merchants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Urgent delivery merchants are viewable by everyone" ON urgent_delivery_merchants;
CREATE POLICY "Urgent delivery merchants are viewable by everyone" ON urgent_delivery_merchants
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Urgent delivery merchants can be created by authenticated users" ON urgent_delivery_merchants;
CREATE POLICY "Urgent delivery merchants can be created by authenticated users" ON urgent_delivery_merchants
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Urgent delivery merchants can be deleted by authenticated users" ON urgent_delivery_merchants;
CREATE POLICY "Urgent delivery merchants can be deleted by authenticated users" ON urgent_delivery_merchants
    FOR DELETE USING (auth.role() = 'authenticated');

ALTER TABLE urgent_delivery_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Urgent delivery categories are viewable by everyone" ON urgent_delivery_categories;
CREATE POLICY "Urgent delivery categories are viewable by everyone" ON urgent_delivery_categories
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Urgent delivery categories can be created by authenticated users" ON urgent_delivery_categories;
CREATE POLICY "Urgent delivery categories can be created by authenticated users" ON urgent_delivery_categories
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Urgent delivery categories can be deleted by authenticated users" ON urgent_delivery_categories;
CREATE POLICY "Urgent delivery categories can be deleted by authenticated users" ON urgent_delivery_categories
    FOR DELETE USING (auth.role() = 'authenticated');

ALTER TABLE urgent_delivery_subcategories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Urgent delivery subcategories are viewable by everyone" ON urgent_delivery_subcategories;
CREATE POLICY "Urgent delivery subcategories are viewable by everyone" ON urgent_delivery_subcategories
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Urgent delivery subcategories can be created by authenticated users" ON urgent_delivery_subcategories;
CREATE POLICY "Urgent delivery subcategories can be created by authenticated users" ON urgent_delivery_subcategories
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Urgent delivery subcategories can be deleted by authenticated users" ON urgent_delivery_subcategories;
CREATE POLICY "Urgent delivery subcategories can be deleted by authenticated users" ON urgent_delivery_subcategories
    FOR DELETE USING (auth.role() = 'authenticated');
