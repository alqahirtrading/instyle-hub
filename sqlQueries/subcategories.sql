-- Create subcategories table
CREATE TABLE IF NOT EXISTS subcategories (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(category_id, name)
);

-- Add subcategories field to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS subcategory_ids JSONB DEFAULT '[]'::jsonb;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_subcategories_category_id ON subcategories(category_id);
CREATE INDEX IF NOT EXISTS idx_subcategories_name ON subcategories(name);
CREATE INDEX IF NOT EXISTS idx_products_subcategory_ids ON products USING GIN(subcategory_ids);

-- Create a trigger to automatically update the updated_at timestamp for subcategories
CREATE OR REPLACE FUNCTION update_subcategories_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_subcategories_updated_at 
    BEFORE UPDATE ON subcategories 
    FOR EACH ROW 
    EXECUTE FUNCTION update_subcategories_updated_at_column();

-- Enable Row Level Security (RLS) for subcategories
ALTER TABLE subcategories ENABLE ROW LEVEL SECURITY;

-- Create policies for subcategories
CREATE POLICY "Subcategories are viewable by everyone" ON subcategories
    FOR SELECT USING (true);

CREATE POLICY "Subcategories can be created by authenticated users" ON subcategories
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Subcategories can be updated by authenticated users" ON subcategories
    FOR UPDATE USING (auth.role() = 'authenticated');

-- Insert some default subcategories for existing categories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Casual Wear' FROM categories c WHERE c.name = 'Fashion'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Formal Wear' FROM categories c WHERE c.name = 'Fashion'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Sportswear' FROM categories c WHERE c.name = 'Fashion'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Cardio Equipment' FROM categories c WHERE c.name = 'Fitness'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Strength Training' FROM categories c WHERE c.name = 'Fitness'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Yoga & Pilates' FROM categories c WHERE c.name = 'Fitness'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Furniture' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Decor' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Kitchen & Dining' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Video Games' FROM categories c WHERE c.name = 'Games'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Board Games' FROM categories c WHERE c.name = 'Games'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Writing Supplies' FROM categories c WHERE c.name = 'Stationery'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Art Supplies' FROM categories c WHERE c.name = 'Stationery'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Smartphones' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Laptops' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Accessories' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;
