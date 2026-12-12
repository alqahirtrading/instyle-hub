-- Create homepage_sections table
CREATE TABLE IF NOT EXISTS homepage_sections (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    section_type VARCHAR(50) NOT NULL CHECK (section_type IN ('simple', 'banner', 'special')),
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    image TEXT, -- Main section image (required for all types)
    banner_images JSONB DEFAULT '[]'::jsonb, -- Array of image URLs for Banner type
    background_image TEXT, -- Background image for Special type
    background_color VARCHAR(50), -- Background color for Special type (hex code)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT valid_time_range CHECK (end_time > start_time)
);

-- Create homepage_section_products table (for individually selected products)
CREATE TABLE IF NOT EXISTS homepage_section_products (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    homepage_section_id UUID NOT NULL REFERENCES homepage_sections(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_homepage_section_product UNIQUE(homepage_section_id, product_id)
);

-- Create homepage_section_merchants table (for merchant-based product selection)
CREATE TABLE IF NOT EXISTS homepage_section_merchants (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    homepage_section_id UUID NOT NULL REFERENCES homepage_sections(id) ON DELETE CASCADE,
    merchant_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_homepage_section_merchant UNIQUE(homepage_section_id, merchant_id)
);

-- Create homepage_section_categories table (for category-based product selection)
CREATE TABLE IF NOT EXISTS homepage_section_categories (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    homepage_section_id UUID NOT NULL REFERENCES homepage_sections(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_homepage_section_category UNIQUE(homepage_section_id, category_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_homepage_sections_section_type ON homepage_sections(section_type);
CREATE INDEX IF NOT EXISTS idx_homepage_sections_start_time ON homepage_sections(start_time);
CREATE INDEX IF NOT EXISTS idx_homepage_sections_end_time ON homepage_sections(end_time);
CREATE INDEX IF NOT EXISTS idx_homepage_sections_is_active ON homepage_sections(is_active);
CREATE INDEX IF NOT EXISTS idx_homepage_sections_created_at ON homepage_sections(created_at);

CREATE INDEX IF NOT EXISTS idx_homepage_section_products_section_id ON homepage_section_products(homepage_section_id);
CREATE INDEX IF NOT EXISTS idx_homepage_section_products_product_id ON homepage_section_products(product_id);

CREATE INDEX IF NOT EXISTS idx_homepage_section_merchants_section_id ON homepage_section_merchants(homepage_section_id);
CREATE INDEX IF NOT EXISTS idx_homepage_section_merchants_merchant_id ON homepage_section_merchants(merchant_id);

CREATE INDEX IF NOT EXISTS idx_homepage_section_categories_section_id ON homepage_section_categories(homepage_section_id);
CREATE INDEX IF NOT EXISTS idx_homepage_section_categories_category_id ON homepage_section_categories(category_id);

-- Create a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_homepage_sections_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_homepage_sections_updated_at 
    BEFORE UPDATE ON homepage_sections 
    FOR EACH ROW 
    EXECUTE FUNCTION update_homepage_sections_updated_at_column();

-- Enable Row Level Security (RLS) for homepage_sections
ALTER TABLE homepage_sections ENABLE ROW LEVEL SECURITY;

-- Create policies for homepage_sections
CREATE POLICY "Homepage sections are viewable by everyone" ON homepage_sections
    FOR SELECT USING (true);

CREATE POLICY "Homepage sections can be created by authenticated users" ON homepage_sections
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Homepage sections can be updated by authenticated users" ON homepage_sections
    FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Homepage sections can be deleted by authenticated users" ON homepage_sections
    FOR DELETE USING (auth.role() = 'authenticated');

-- Enable Row Level Security (RLS) for homepage_section_products
ALTER TABLE homepage_section_products ENABLE ROW LEVEL SECURITY;

-- Create policies for homepage_section_products
CREATE POLICY "Homepage section products are viewable by everyone" ON homepage_section_products
    FOR SELECT USING (true);

CREATE POLICY "Homepage section products can be created by authenticated users" ON homepage_section_products
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Homepage section products can be deleted by authenticated users" ON homepage_section_products
    FOR DELETE USING (auth.role() = 'authenticated');

-- Enable Row Level Security (RLS) for homepage_section_merchants
ALTER TABLE homepage_section_merchants ENABLE ROW LEVEL SECURITY;

-- Create policies for homepage_section_merchants
CREATE POLICY "Homepage section merchants are viewable by everyone" ON homepage_section_merchants
    FOR SELECT USING (true);

CREATE POLICY "Homepage section merchants can be created by authenticated users" ON homepage_section_merchants
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Homepage section merchants can be deleted by authenticated users" ON homepage_section_merchants
    FOR DELETE USING (auth.role() = 'authenticated');

-- Enable Row Level Security (RLS) for homepage_section_categories
ALTER TABLE homepage_section_categories ENABLE ROW LEVEL SECURITY;

-- Create policies for homepage_section_categories
CREATE POLICY "Homepage section categories are viewable by everyone" ON homepage_section_categories
    FOR SELECT USING (true);

CREATE POLICY "Homepage section categories can be created by authenticated users" ON homepage_section_categories
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Homepage section categories can be deleted by authenticated users" ON homepage_section_categories
    FOR DELETE USING (auth.role() = 'authenticated');

