-- Insert products for user 59b63dbd-f47d-4bbc-aa67-8ff427575738
-- This script creates at least 10 products across different categories

-- Ensure admin_price, commission_amount, and commission_type columns exist (if not already present)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'products' 
        AND column_name = 'admin_price'
    ) THEN
        ALTER TABLE products ADD COLUMN admin_price DECIMAL(10,2);
        RAISE NOTICE 'Added admin_price column to products table';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'products' 
        AND column_name = 'commission_amount'
    ) THEN
        ALTER TABLE products ADD COLUMN commission_amount DECIMAL(10,2);
        RAISE NOTICE 'Added commission_amount column to products table';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'products' 
        AND column_name = 'commission_type'
    ) THEN
        ALTER TABLE products ADD COLUMN commission_type VARCHAR(50) CHECK (commission_type IN ('percentage', 'fixed'));
        RAISE NOTICE 'Added commission_type column to products table';
    END IF;
END $$;

DO $$
DECLARE
    target_user_id UUID := '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid;
    fashion_id UUID;
    electronics_id UUID;
    beauty_id UUID;
    sports_id UUID;
    home_id UUID;
    fitness_id UUID;
    living_id UUID;
    games_id UUID;
    stationery_id UUID;
    books_id UUID;
BEGIN
    -- Ensure categories exist and get their IDs
    INSERT INTO categories (name) VALUES
        ('Fashion'),
        ('Electronics'),
        ('Beauty'),
        ('Sports'),
        ('Home & Garden'),
        ('Fitness'),
        ('Living'),
        ('Games'),
        ('Stationery'),
        ('Books')
    ON CONFLICT (name) DO NOTHING;

    -- Get category IDs
    SELECT id INTO fashion_id FROM categories WHERE name = 'Fashion' LIMIT 1;
    SELECT id INTO electronics_id FROM categories WHERE name = 'Electronics' LIMIT 1;
    SELECT id INTO beauty_id FROM categories WHERE name = 'Beauty' LIMIT 1;
    SELECT id INTO sports_id FROM categories WHERE name = 'Sports' LIMIT 1;
    SELECT id INTO home_id FROM categories WHERE name = 'Home & Garden' LIMIT 1;
    SELECT id INTO fitness_id FROM categories WHERE name = 'Fitness' LIMIT 1;
    SELECT id INTO living_id FROM categories WHERE name = 'Living' LIMIT 1;
    SELECT id INTO games_id FROM categories WHERE name = 'Games' LIMIT 1;
    SELECT id INTO stationery_id FROM categories WHERE name = 'Stationery' LIMIT 1;
    SELECT id INTO books_id FROM categories WHERE name = 'Books' LIMIT 1;

    -- Insert products
    INSERT INTO products (
        user_id,
        category_id,
        name,
        description,
        price,
        admin_price,
        commission_amount,
        commission_type,
        quantity,
        status,
        image_urls,
        has_variants,
        variants,
        has_brand,
        brand,
        has_material,
        material
    ) VALUES
    -- Fashion Products
    (
        target_user_id,
        fashion_id,
        'Classic White Cotton T-Shirt',
        'Premium quality cotton t-shirt with comfortable fit. Perfect for everyday wear. Available in multiple sizes.',
        599.00,
        499.00,
        50.00,
        'percentage',
        50,
        'active',
        '["https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400"]'::jsonb,
        true,
        '[
            {"id": "var1", "size": "S", "color": "White", "quantity": 10},
            {"id": "var2", "size": "M", "color": "White", "quantity": 15},
            {"id": "var3", "size": "L", "color": "White", "quantity": 15},
            {"id": "var4", "size": "XL", "color": "White", "quantity": 10}
        ]'::jsonb,
        true,
        'Premium Basics',
        true,
        '100% Cotton'
    ),
    (
        target_user_id,
        fashion_id,
        'Slim Fit Denim Jeans',
        'Modern slim-fit jeans with stretch fabric for comfort. Perfect for casual and semi-formal occasions.',
        1299.00,
        999.00,
        100.00,
        'fixed',
        30,
        'active',
        '["https://images.unsplash.com/photo-1542272604-787c137553f3?w=400"]'::jsonb,
        true,
        '[
            {"id": "var5", "size": "30", "color": "Blue", "quantity": 8},
            {"id": "var6", "size": "32", "color": "Blue", "quantity": 10},
            {"id": "var7", "size": "34", "color": "Blue", "quantity": 7},
            {"id": "var8", "size": "36", "color": "Blue", "quantity": 5}
        ]'::jsonb,
        true,
        'Denim Co',
        true,
        '98% Cotton, 2% Elastane'
    ),
    (
        target_user_id,
        fashion_id,
        'Leather Jacket',
        'Genuine leather jacket with quilted lining. Stylish and warm, perfect for winter season.',
        3499.00,
        2799.00,
        10.00,
        'percentage',
        15,
        'active',
        '["https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400"]'::jsonb,
        true,
        '[
            {"id": "var9", "size": "M", "color": "Black", "quantity": 5},
            {"id": "var10", "size": "L", "color": "Black", "quantity": 5},
            {"id": "var11", "size": "XL", "color": "Black", "quantity": 5}
        ]'::jsonb,
        true,
        'Leather Works',
        true,
        '100% Genuine Leather'
    ),
    -- Electronics Products
    (
        target_user_id,
        electronics_id,
        'Wireless Bluetooth Headphones',
        'Premium noise-cancelling wireless headphones with 30-hour battery life. Perfect for music lovers.',
        2999.00,
        2499.00,
        15.00,
        'percentage',
        25,
        'active',
        '["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400"]'::jsonb,
        false,
        '[]'::jsonb,
        true,
        'SoundMax',
        false,
        NULL
    ),
    (
        target_user_id,
        electronics_id,
        'Smart Watch Series 5',
        'Feature-rich smartwatch with heart rate monitor, GPS, and 7-day battery life. Water resistant.',
        5999.00,
        4999.00,
        500.00,
        'fixed',
        20,
        'active',
        '["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400"]'::jsonb,
        true,
        '[
            {"id": "var12", "size": "42mm", "color": "Black", "quantity": 10},
            {"id": "var13", "size": "42mm", "color": "Silver", "quantity": 5},
            {"id": "var14", "size": "46mm", "color": "Black", "quantity": 5}
        ]'::jsonb,
        true,
        'TechWear',
        false,
        NULL
    ),
    (
        target_user_id,
        electronics_id,
        'Portable Power Bank 20000mAh',
        'High-capacity power bank with fast charging support. Can charge multiple devices simultaneously.',
        1299.00,
        999.00,
        12.00,
        'percentage',
        40,
        'active',
        '["https://images.unsplash.com/photo-1609091839311-d5365f9ff1c0?w=400"]'::jsonb,
        false,
        '[]'::jsonb,
        true,
        'PowerTech',
        false,
        NULL
    ),
    -- Beauty Products
    (
        target_user_id,
        beauty_id,
        'Matte Lipstick Set - 6 Shades',
        'Long-lasting matte lipstick set with 6 trendy shades. Cruelty-free and vegan formula.',
        899.00,
        699.00,
        20.00,
        'percentage',
        35,
        'active',
        '["https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=400"]'::jsonb,
        false,
        '[]'::jsonb,
        true,
        'Beauty Glow',
        false,
        NULL
    ),
    (
        target_user_id,
        beauty_id,
        'Vitamin C Face Serum',
        'Brightening face serum with 20% Vitamin C. Reduces dark spots and improves skin texture.',
        1299.00,
        999.00,
        18.00,
        'percentage',
        28,
        'active',
        '["https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400"]'::jsonb,
        false,
        '[]'::jsonb,
        true,
        'SkinCare Pro',
        false,
        NULL
    ),
    -- Sports Products
    (
        target_user_id,
        sports_id,
        'Professional Running Shoes',
        'Lightweight running shoes with cushioned sole and breathable mesh upper. Perfect for daily runs.',
        2499.00,
        1999.00,
        200.00,
        'fixed',
        45,
        'active',
        '["https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400"]'::jsonb,
        true,
        '[
            {"id": "var15", "size": "40", "color": "Black/White", "quantity": 10},
            {"id": "var16", "size": "41", "color": "Black/White", "quantity": 12},
            {"id": "var17", "size": "42", "color": "Black/White", "quantity": 13},
            {"id": "var18", "size": "43", "color": "Black/White", "quantity": 10}
        ]'::jsonb,
        true,
        'RunFast',
        true,
        'Mesh and Synthetic Leather'
    ),
    (
        target_user_id,
        sports_id,
        'Yoga Mat Premium',
        'Non-slip yoga mat with extra cushioning. Eco-friendly material, easy to clean.',
        899.00,
        699.00,
        15.00,
        'percentage',
        60,
        'active',
        '["https://images.unsplash.com/photo-1601925260368-ae2f83d34dc0?w=400"]'::jsonb,
        false,
        '[]'::jsonb,
        true,
        'FitLife',
        true,
        'TPE Material'
    ),
    -- Home & Garden Products
    (
        target_user_id,
        home_id,
        'Ceramic Coffee Mug Set - 4 Pieces',
        'Beautiful ceramic coffee mugs with ergonomic handle. Dishwasher and microwave safe.',
        599.00,
        449.00,
        10.00,
        'percentage',
        50,
        'active',
        '["https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=400"]'::jsonb,
        false,
        '[]'::jsonb,
        false,
        NULL,
        true,
        'Ceramic'
    ),
    (
        target_user_id,
        home_id,
        'LED Desk Lamp with USB Port',
        'Modern LED desk lamp with adjustable brightness and USB charging port. Energy efficient.',
        1299.00,
        999.00,
        150.00,
        'fixed',
        30,
        'active',
        '["https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400"]'::jsonb,
        false,
        '[]'::jsonb,
        true,
        'LightHome',
        false,
        NULL
    ),
    -- Stationery Products
    (
        target_user_id,
        stationery_id,
        'Premium Pen Set - 12 Colors',
        'High-quality gel pen set with 12 vibrant colors. Smooth writing experience.',
        299.00,
        199.00,
        5.00,
        'percentage',
        80,
        'active',
        '["https://images.unsplash.com/photo-1583484963886-cfe2bff2945f?w=400"]'::jsonb,
        false,
        '[]'::jsonb,
        true,
        'WriteWell',
        false,
        NULL
    ),
    -- Books
    (
        target_user_id,
        books_id,
        'The Complete Guide to Web Development',
        'Comprehensive guide covering HTML, CSS, JavaScript, and modern frameworks. Perfect for beginners.',
        899.00,
        699.00,
        12.00,
        'percentage',
        25,
        'active',
        '["https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400"]'::jsonb,
        false,
        '[]'::jsonb,
        false,
        NULL,
        false,
        NULL
    ),
    -- Fitness Products
    (
        target_user_id,
        fitness_id,
        'Adjustable Dumbbell Set',
        'Space-saving adjustable dumbbells with weight range 5-25kg per dumbbell. Perfect for home gym.',
        4999.00,
        3999.00,
        8.00,
        'percentage',
        15,
        'active',
        '["https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400"]'::jsonb,
        false,
        '[]'::jsonb,
        true,
        'FitGear',
        false,
        NULL
    );

    RAISE NOTICE 'Successfully inserted 15 products for user %', target_user_id;
END $$;

-- Verify the products were inserted
SELECT 
    p.id,
    p.name,
    p.price,
    p.admin_price,
    p.commission_amount,
    p.commission_type,
    p.quantity,
    p.status,
    c.name as category_name,
    p.has_variants,
    CASE 
        WHEN p.has_variants THEN jsonb_array_length(p.variants)
        ELSE 0
    END as variant_count
FROM products p
JOIN categories c ON p.category_id = c.id
WHERE p.user_id = '59b63dbd-f47d-4bbc-aa67-8ff427575738'::uuid
ORDER BY p.created_at DESC;
