-- Insert sample products for testing search functionality
-- Run this script in your Supabase SQL editor to populate the products table

-- First, make sure we have some categories
INSERT INTO categories (name) VALUES 
('Electronics'),
('Clothing'),
('Shoes'),
('Accessories'),
('Home & Garden'),
('Sports & Fitness'),
('Beauty & Health'),
('Books & Media'),
('Toys & Games'),
('Automotive'),
('Jewelry'),
('Watches'),
('Bags & Luggage'),
('Kitchen & Dining'),
('Furniture'),
('Outdoor & Camping')
ON CONFLICT (name) DO NOTHING;

-- Get category IDs for reference
DO $$
DECLARE
    electronics_id UUID;
    clothing_id UUID;
    shoes_id UUID;
    watches_id UUID;
    accessories_id UUID;
BEGIN
    -- Get category IDs
    SELECT id INTO electronics_id FROM categories WHERE name = 'Electronics';
    SELECT id INTO clothing_id FROM categories WHERE name = 'Clothing';
    SELECT id INTO shoes_id FROM categories WHERE name = 'Shoes';
    SELECT id INTO watches_id FROM categories WHERE name = 'Watches';
    SELECT id INTO accessories_id FROM categories WHERE name = 'Accessories';

    -- Insert sample products
    INSERT INTO products (
        name,
        description,
        price,
        quantity,
        status,
        category_id,
        image_urls,
        has_variants,
        variants,
        user_id
    ) VALUES 
    -- Electronics
    (
        'iPhone 15 Pro Max',
        'Latest iPhone with advanced camera system and A17 Pro chip',
        4500,
        50,
        'active',
        electronics_id,
        ARRAY['https://via.placeholder.com/400x400?text=iPhone+15+Pro+Max'],
        true,
        '[
            {"id": "1", "size": "128GB", "color": "Natural Titanium", "quantity": 20},
            {"id": "2", "size": "256GB", "color": "Natural Titanium", "quantity": 15},
            {"id": "3", "size": "512GB", "color": "Natural Titanium", "quantity": 10}
        ]'::jsonb,
        '00000000-0000-0000-0000-000000000001'::uuid
    ),
    (
        'Samsung Galaxy S24 Ultra',
        'Premium Android smartphone with S Pen and advanced AI features',
        3800,
        40,
        'active',
        electronics_id,
        ARRAY['https://via.placeholder.com/400x400?text=Galaxy+S24+Ultra'],
        true,
        '[
            {"id": "4", "size": "256GB", "color": "Titanium Black", "quantity": 25},
            {"id": "5", "size": "512GB", "color": "Titanium Black", "quantity": 15}
        ]'::jsonb,
        '00000000-0000-0000-0000-000000000001'::uuid
    ),
    -- Clothing
    (
        'Nike Air Jordan 1 Retro High',
        'Classic basketball sneakers with premium leather construction',
        1200,
        100,
        'active',
        shoes_id,
        ARRAY['https://via.placeholder.com/400x400?text=Air+Jordan+1'],
        true,
        '[
            {"id": "6", "size": "42", "color": "Black/Red", "quantity": 30},
            {"id": "7", "size": "43", "color": "Black/Red", "quantity": 25},
            {"id": "8", "size": "44", "color": "Black/Red", "quantity": 20}
        ]'::jsonb,
        '00000000-0000-0000-0000-000000000001'::uuid
    ),
    (
        'Adidas Ultraboost 22',
        'Premium running shoes with responsive Boost midsole',
        950,
        80,
        'active',
        shoes_id,
        ARRAY['https://via.placeholder.com/400x400?text=Ultraboost+22'],
        true,
        '[
            {"id": "9", "size": "41", "color": "White", "quantity": 20},
            {"id": "10", "size": "42", "color": "White", "quantity": 25},
            {"id": "11", "size": "43", "color": "White", "quantity": 20}
        ]'::jsonb,
        '00000000-0000-0000-0000-000000000001'::uuid
    ),
    -- Watches
    (
        'Apple Watch Series 9',
        'Advanced smartwatch with health monitoring and fitness tracking',
        1800,
        60,
        'active',
        watches_id,
        ARRAY['https://via.placeholder.com/400x400?text=Apple+Watch+9'],
        true,
        '[
            {"id": "12", "size": "41mm", "color": "Aluminum", "quantity": 30},
            {"id": "13", "size": "45mm", "color": "Aluminum", "quantity": 30}
        ]'::jsonb,
        '00000000-0000-0000-0000-000000000001'::uuid
    ),
    (
        'Casio G-Shock DW5600',
        'Durable digital watch with shock resistance and water resistance',
        350,
        120,
        'active',
        watches_id,
        ARRAY['https://via.placeholder.com/400x400?text=G-Shock+DW5600'],
        false,
        NULL,
        '00000000-0000-0000-0000-000000000001'::uuid
    ),
    -- Clothing
    (
        'Levi\'s 501 Original Jeans',
        'Classic straight-leg jeans with button fly and 5-pocket styling',
        450,
        200,
        'active',
        clothing_id,
        ARRAY['https://via.placeholder.com/400x400?text=Levis+501'],
        true,
        '[
            {"id": "14", "size": "30x32", "color": "Blue", "quantity": 40},
            {"id": "15", "size": "32x32", "color": "Blue", "quantity": 50},
            {"id": "16", "size": "34x32", "color": "Blue", "quantity": 45}
        ]'::jsonb,
        '00000000-0000-0000-0000-000000000001'::uuid
    ),
    (
        'Uniqlo Cotton T-Shirt',
        'Soft cotton crew neck t-shirt with comfortable fit',
        120,
        300,
        'active',
        clothing_id,
        ARRAY['https://via.placeholder.com/400x400?text=Uniqlo+T-Shirt'],
        true,
        '[
            {"id": "17", "size": "S", "color": "White", "quantity": 100},
            {"id": "18", "size": "M", "color": "White", "quantity": 100},
            {"id": "19", "size": "L", "color": "White", "quantity": 100}
        ]'::jsonb,
        '00000000-0000-0000-0000-000000000001'::uuid
    )
    ON CONFLICT (name) DO NOTHING;

    RAISE NOTICE 'Sample products inserted successfully';
END $$;

-- Verify the products were inserted
SELECT 
    p.name,
    p.price,
    p.quantity,
    p.status,
    c.name as category_name,
    p.has_variants,
    p.variants
FROM products p
JOIN categories c ON p.category_id = c.id
ORDER BY c.name, p.name;
