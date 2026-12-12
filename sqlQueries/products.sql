-- Create categories table
CREATE TABLE IF NOT EXISTS categories (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create products table
CREATE TABLE IF NOT EXISTS products (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    image_urls JSONB DEFAULT '[]'::jsonb,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'draft', 'archived')),
    quantity INTEGER DEFAULT 0 CHECK (quantity >= 0),
    price DECIMAL(10,2) DEFAULT 0.00 CHECK (price >= 0),
    cut_price DECIMAL(10,2) CHECK (cut_price >= 0),
    subcategory_ids JSONB DEFAULT '[]'::jsonb,
    
    -- Dynamic product attributes
    has_variants BOOLEAN DEFAULT false,
    variants JSONB DEFAULT '[]'::jsonb, -- Array of objects: [{"size": "S", "color": "Red", "quantity": 10}, {"size": "M", "color": "Blue", "quantity": 15}]
    size_chart_image TEXT, -- URL to size chart image
    
    has_dimensions BOOLEAN DEFAULT false,
    dimensions JSONB DEFAULT '{}'::jsonb, -- {length, width, height, unit}
    
    has_weight BOOLEAN DEFAULT false,
    weight DECIMAL(8,2), -- Weight in grams
    weight_unit VARCHAR(10) DEFAULT 'g', -- g, kg, lb, oz
    
    has_material BOOLEAN DEFAULT false,
    material VARCHAR(255),
    
    has_brand BOOLEAN DEFAULT false,
    brand VARCHAR(255),
    
    has_model BOOLEAN DEFAULT false,
    model VARCHAR(255),
    
    has_warranty BOOLEAN DEFAULT false,
    warranty_period INTEGER, -- Warranty period in months
    warranty_description TEXT,
    
    has_specifications BOOLEAN DEFAULT false,
    specifications JSONB DEFAULT '{}'::jsonb, -- Technical specifications
    
    has_care_instructions BOOLEAN DEFAULT false,
    care_instructions TEXT,
    
    has_ingredients BOOLEAN DEFAULT false,
    ingredients TEXT, -- For beauty/health products
    
    has_expiry_date BOOLEAN DEFAULT false,
    expiry_date DATE,
    
    has_condition BOOLEAN DEFAULT false,
    condition VARCHAR(50), -- new, used, refurbished
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
-- Note: average_rating and review_count are added by sqlQueries/migrations/add_product_ratings_complete.sql
-- and are maintained by triggers on the reviews table (INSERT/UPDATE/DELETE).

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_products_created_at ON products(created_at);

-- Create a trigger to automatically update the updated_at timestamp for categories
CREATE OR REPLACE FUNCTION update_categories_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_categories_updated_at 
    BEFORE UPDATE ON categories 
    FOR EACH ROW 
    EXECUTE FUNCTION update_categories_updated_at_column();

-- Create a trigger to automatically update the updated_at timestamp for products
CREATE OR REPLACE FUNCTION update_products_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_products_updated_at 
    BEFORE UPDATE ON products 
    FOR EACH ROW 
    EXECUTE FUNCTION update_products_updated_at_column();

-- Enable Row Level Security (RLS) for categories
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

-- Create policies for categories
CREATE POLICY "Categories are viewable by everyone" ON categories
    FOR SELECT USING (true);

CREATE POLICY "Categories can be created by authenticated users" ON categories
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Categories can be updated by authenticated users" ON categories
    FOR UPDATE USING (auth.role() = 'authenticated');

-- Enable Row Level Security (RLS) for products
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Create policies for products
CREATE POLICY "Products are viewable by everyone" ON products
    FOR SELECT USING (true);

CREATE POLICY "Users can create their own products" ON products
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own products" ON products
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own products" ON products
    FOR DELETE USING (auth.uid() = user_id);

-- Insert some default categories
INSERT INTO categories (name) VALUES
    ('Fashion'),
    ('Fitness'),
    ('Living'),
    ('Games'),
    ('Stationery'),
    ('Electronics'),
    ('Beauty'),
    ('Sports'),
    ('Books'),
    ('Home & Garden')
ON CONFLICT (name) DO NOTHING;
