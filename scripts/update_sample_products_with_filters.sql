-- Update sample products with brands, materials, and conditions for testing filters
-- Run this script in your Supabase SQL editor after running insert_sample_products.sql

-- Update iPhone with brand and condition
UPDATE products 
SET 
    has_brand = true,
    brand = 'Apple',
    has_condition = true,
    condition = 'New'
WHERE name = 'iPhone 15 Pro Max';

-- Update Samsung Galaxy with brand and condition
UPDATE products 
SET 
    has_brand = true,
    brand = 'Samsung',
    has_condition = true,
    condition = 'New'
WHERE name = 'Samsung Galaxy S24 Ultra';

-- Update Nike Air Jordan with brand, material, and condition
UPDATE products 
SET 
    has_brand = true,
    brand = 'Nike',
    has_material = true,
    material = 'Leather',
    has_condition = true,
    condition = 'New'
WHERE name = 'Nike Air Jordan 1 Retro High';

-- Update Adidas Ultraboost with brand, material, and condition
UPDATE products 
SET 
    has_brand = true,
    brand = 'Adidas',
    has_material = true,
    material = 'Mesh',
    has_condition = true,
    condition = 'New'
WHERE name = 'Adidas Ultraboost 22';

-- Update Apple Watch with brand and condition
UPDATE products 
SET 
    has_brand = true,
    brand = 'Apple',
    has_condition = true,
    condition = 'New'
WHERE name = 'Apple Watch Series 9';

-- Update Casio G-Shock with brand, material, and condition
UPDATE products 
SET 
    has_brand = true,
    brand = 'Casio',
    has_material = true,
    material = 'Plastic',
    has_condition = true,
    condition = 'New'
WHERE name = 'Casio G-Shock DW5600';

-- Update Levi's jeans with brand, material, and condition
UPDATE products 
SET 
    has_brand = true,
    brand = 'Levi\'s',
    has_material = true,
    material = 'Denim',
    has_condition = true,
    condition = 'New'
WHERE name = 'Levi\'s 501 Original Jeans';

-- Update Uniqlo t-shirt with brand, material, and condition
UPDATE products 
SET 
    has_brand = true,
    brand = 'Uniqlo',
    has_material = true,
    material = 'Cotton',
    has_condition = true,
    condition = 'New'
WHERE name = 'Uniqlo Cotton T-Shirt';

-- Add some additional products with different brands, materials, and conditions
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
    has_brand,
    brand,
    has_material,
    material,
    has_condition,
    condition,
    user_id
) VALUES 
-- Add a used product
(
    'Sony WH-1000XM4 Headphones',
    'Premium noise-canceling headphones with excellent sound quality',
    800,
    15,
    'active',
    (SELECT id FROM categories WHERE name = 'Electronics'),
    ARRAY['https://via.placeholder.com/400x400?text=Sony+WH1000XM4'],
    true,
    '[
        {"id": "20", "size": "One Size", "color": "Black", "quantity": 10},
        {"id": "21", "size": "One Size", "color": "Silver", "quantity": 5}
    ]'::jsonb,
    true,
    'Sony',
    true,
    'Plastic',
    true,
    'Used',
    '00000000-0000-0000-0000-000000000001'::uuid
),
-- Add a refurbished product
(
    'MacBook Air M2',
    'Lightweight laptop with Apple M2 chip and all-day battery life',
    3200,
    8,
    'active',
    (SELECT id FROM categories WHERE name = 'Electronics'),
    ARRAY['https://via.placeholder.com/400x400?text=MacBook+Air+M2'],
    true,
    '[
        {"id": "22", "size": "13.6-inch", "color": "Space Gray", "quantity": 5},
        {"id": "23", "size": "13.6-inch", "color": "Silver", "quantity": 3}
    ]'::jsonb,
    true,
    'Apple',
    true,
    'Aluminum',
    true,
    'Refurbished',
    '00000000-0000-0000-0000-000000000001'::uuid
),
-- Add a vintage product
(
    'Vintage Denim Jacket',
    'Classic denim jacket with authentic vintage styling',
    280,
    5,
    'active',
    (SELECT id FROM categories WHERE name = 'Clothing'),
    ARRAY['https://via.placeholder.com/400x400?text=Vintage+Denim+Jacket'],
    true,
    '[
        {"id": "24", "size": "M", "color": "Blue", "quantity": 3},
        {"id": "25", "size": "L", "color": "Blue", "quantity": 2}
    ]'::jsonb,
    false,
    NULL,
    true,
    'Denim',
    true,
    'Vintage',
    '00000000-0000-0000-0000-000000000001'::uuid
)
ON CONFLICT (name) DO NOTHING;

-- Verify the updates
SELECT 
    p.name,
    p.brand,
    p.material,
    p.condition,
    c.name as category_name,
    p.has_variants,
    p.variants
FROM products p
JOIN categories c ON p.category_id = c.id
WHERE p.brand IS NOT NULL OR p.material IS NOT NULL OR p.condition IS NOT NULL
ORDER BY p.brand, p.material, p.condition;

-- Show all available brands, materials, and conditions for testing filters
SELECT DISTINCT brand FROM products WHERE brand IS NOT NULL ORDER BY brand;
SELECT DISTINCT material FROM products WHERE material IS NOT NULL ORDER BY material;
SELECT DISTINCT condition FROM products WHERE condition IS NOT NULL ORDER BY condition;
