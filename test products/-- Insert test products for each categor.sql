-- Insert test products for each category
-- User ID: 2dfc15fb-cb67-4029-ba6a-b15f2df7df02
-- 2 products per category (20 total products)

-- Games Category (19223b90-7e9e-4da8-a9f9-ec76b9c27589)
INSERT INTO products (
    user_id, category_id, name, description, image_urls, price, quantity, status,
    has_variants, variants, has_brand, brand, has_weight, weight, weight_unit,
    has_dimensions, dimensions, has_material, material
) VALUES 
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '19223b90-7e9e-4da8-a9f9-ec76b9c27589',
    'Monopoly Classic Board Game',
    'The classic property trading game for 2-8 players. Buy, sell, and trade properties to become the wealthiest player.',
    '["https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?w=400&h=300&fit=crop&q=80"]',
    29.99,
    15,
    'active',
    false,
    '[]'::jsonb,
    true,
    'Hasbro',
    true,
    1200.00,
    'g',
    true,
    '{"length": 40, "width": 40, "height": 5, "unit": "cm"}'::jsonb,
    true,
    'Cardboard, Plastic'
),
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '19223b90-7e9e-4da8-a9f9-ec76b9c27589',
    'Nintendo Switch Console',
    'Portable gaming console with detachable Joy-Con controllers. Play at home or on the go.',
    '["https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?w=400&h=300&fit=crop&q=80"]',
    299.99,
    8,
    'active',
    false,
    '[]'::jsonb,
    true,
    'Nintendo',
    true,
    398.00,
    'g',
    true,
    '{"length": 23.9, "width": 10.2, "height": 1.4, "unit": "cm"}'::jsonb,
    true,
    'Plastic, Metal'
);

-- Living Category (2c16b39a-bd33-4fd3-ae3d-bfccb67feb2b)
INSERT INTO products (
    user_id, category_id, name, description, image_urls, price, quantity, status,
    has_brand, brand, has_weight, weight, weight_unit,
    has_dimensions, dimensions, has_material, material
) VALUES 
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '2c16b39a-bd33-4fd3-ae3d-bfccb67feb2b',
    'Modern Coffee Table',
    'Sleek and minimalist coffee table perfect for any living room. Features a tempered glass top and metal legs.',
    '["https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop&q=80"]',
    199.99,
    5,
    'active',
    true,
    'IKEA',
    true,
    25000.00,
    'g',
    true,
    '{"length": 120, "width": 60, "height": 45, "unit": "cm"}'::jsonb,
    true,
    'Glass, Steel'
),
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '2c16b39a-bd33-4fd3-ae3d-bfccb67feb2b',
    'Decorative Throw Pillows Set',
    'Set of 2 premium velvet throw pillows with geometric patterns. Perfect for adding color and comfort to your sofa.',
    '["https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop&q=80"]',
    49.99,
    12,
    'active',
    false,
    null,
    true,
    800.00,
    'g',
    true,
    '{"length": 50, "width": 50, "height": 15, "unit": "cm"}'::jsonb,
    true,
    'Velvet, Cotton'
);

-- Books Category (35a74eb6-589b-49b4-8a1c-04baea6b9c9d)
INSERT INTO products (
    user_id, category_id, name, description, image_urls, price, quantity, status,
    has_brand, brand, has_weight, weight, weight_unit,
    has_dimensions, dimensions, has_material, material
) VALUES 
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '35a74eb6-589b-49b4-8a1c-04baea6b9c9d',
    'The Great Gatsby',
    'Classic American novel by F. Scott Fitzgerald. A tale of wealth, love, and the American Dream in the 1920s.',
    '["https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&h=300&fit=crop&q=80"]',
    12.99,
    25,
    'active',
    true,
    'Scribner',
    true,
    280.00,
    'g',
    true,
    '{"length": 20.3, "width": 13.3, "height": 1.9, "unit": "cm"}'::jsonb,
    true,
    'Paper, Cardboard'
),
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '35a74eb6-589b-49b4-8a1c-04baea6b9c9d',
    'JavaScript: The Definitive Guide',
    'Comprehensive guide to JavaScript programming. Perfect for developers looking to master modern JavaScript.',
    '["https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&h=300&fit=crop&q=80"]',
    45.99,
    18,
    'active',
    true,
    'O''Reilly Media',
    true,
    1200.00,
    'g',
    true,
    '{"length": 23.5, "width": 18.4, "height": 4.1, "unit": "cm"}'::jsonb,
    true,
    'Paper, Cardboard'
);

-- Electronics Category (4d55f321-da0a-4834-9e3b-9f95f4d23855)
INSERT INTO products (
    user_id, category_id, name, description, image_urls, price, quantity, status,
    has_brand, brand, has_model, model, has_warranty, warranty_period, warranty_description,
    has_specifications, specifications, has_weight, weight, weight_unit,
    has_dimensions, dimensions, has_material, material
) VALUES 
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '4d55f321-da0a-4834-9e3b-9f95f4d23855',
    'iPhone 15 Pro',
    'Latest iPhone with titanium design, A17 Pro chip, and advanced camera system. 128GB storage.',
    '["https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&h=300&fit=crop&q=80"]',
    999.99,
    6,
    'active',
    true,
    'Apple',
    true,
    'iPhone 15 Pro',
    true,
    12,
    '1 year manufacturer warranty covering hardware defects',
    true,
    '{"storage": "128GB", "display": "6.1-inch Super Retina XDR", "camera": "48MP Main, 12MP Ultra Wide, 12MP Telephoto", "battery": "Up to 23 hours video playback", "processor": "A17 Pro chip"}'::jsonb,
    true,
    187.00,
    'g',
    true,
    '{"length": 14.67, "width": 7.15, "height": 0.83, "unit": "cm"}'::jsonb,
    true,
    'Titanium, Glass'
),
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '4d55f321-da0a-4834-9e3b-9f95f4d23855',
    'Sony WH-1000XM5 Headphones',
    'Industry-leading noise canceling wireless headphones with 30-hour battery life and premium sound quality.',
    '["https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&h=300&fit=crop&q=80"]',
    399.99,
    10,
    'active',
    true,
    'Sony',
    true,
    'WH-1000XM5',
    true,
    12,
    '1 year manufacturer warranty',
    true,
    '{"battery_life": "30 hours", "noise_canceling": "Industry-leading", "connectivity": "Bluetooth 5.2", "driver_size": "30mm", "frequency_response": "4Hz-40kHz"}'::jsonb,
    true,
    250.00,
    'g',
    true,
    '{"length": 20.5, "width": 16.5, "height": 7.5, "unit": "cm"}'::jsonb,
    true,
    'Plastic, Metal, Leather'
);

-- Home & Garden Category (5690e97e-2430-4dc1-8457-5fbcfd76f5cd)
INSERT INTO products (
    user_id, category_id, name, description, image_urls, price, quantity, status,
    has_brand, brand, has_weight, weight, weight_unit,
    has_dimensions, dimensions, has_material, material
) VALUES 
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '5690e97e-2430-4dc1-8457-5fbcfd76f5cd',
    'Succulent Plant Collection',
    'Set of 6 different succulent plants in decorative ceramic pots. Perfect for beginners and plant enthusiasts.',
    '["https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop&q=80"]',
    39.99,
    20,
    'active',
    false,
    null,
    true,
    2000.00,
    'g',
    true,
    '{"length": 15, "width": 15, "height": 20, "unit": "cm"}'::jsonb,
    true,
    'Ceramic, Soil, Plants'
),
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '5690e97e-2430-4dc1-8457-5fbcfd76f5cd',
    'Garden Tool Set',
    'Professional 5-piece garden tool set including trowel, pruners, gloves, and watering can. Made from durable materials.',
    '["https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop&q=80"]',
    59.99,
    8,
    'active',
    true,
    'Fiskars',
    true,
    1500.00,
    'g',
    true,
    '{"length": 35, "width": 15, "height": 8, "unit": "cm"}'::jsonb,
    true,
    'Steel, Plastic, Rubber'
);

-- Beauty Category (6bb60601-e996-4cc2-bd19-4b0a8a3a7eb1)
INSERT INTO products (
    user_id, category_id, name, description, image_urls, price, quantity, status,
    has_variants, variants, has_brand, brand, has_ingredients, ingredients,
    has_expiry_date, expiry_date, has_weight, weight, weight_unit,
    has_dimensions, dimensions, has_material, material
) VALUES 
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '6bb60601-e996-4cc2-bd19-4b0a8a3a7eb1',
    'Hydrating Face Serum',
    'Anti-aging vitamin C serum with hyaluronic acid. Brightens skin and reduces fine lines. Suitable for all skin types.',
    '["https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=400&h=300&fit=crop&q=80"]',
    29.99,
    30,
    'active',
    true,
    '[{"id": "variant_1", "shade": "Original Formula", "quantity": 50}, {"id": "variant_2", "shade": "Vitamin C Boost", "quantity": 30}, {"id": "variant_3", "shade": "Retinol Night", "quantity": 25}]'::jsonb,
    true,
    'The Ordinary',
    true,
    'Vitamin C, Hyaluronic Acid, Niacinamide, Water, Glycerin',
    true,
    '2025-12-31',
    true,
    30.00,
    'ml',
    true,
    '{"length": 4, "width": 4, "height": 12, "unit": "cm"}'::jsonb,
    true,
    'Glass, Plastic'
),
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '6bb60601-e996-4cc2-bd19-4b0a8a3a7eb1',
    'Matte Lipstick Set',
    'Set of 6 long-lasting matte lipsticks in trending colors. Cruelty-free and vegan formula.',
    '["https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=400&h=300&fit=crop&q=80"]',
    24.99,
    15,
    'active',
    true,
    '[{"id": "variant_4", "shade": "Nude Rose", "quantity": 20}, {"id": "variant_5", "shade": "Classic Red", "quantity": 18}, {"id": "variant_6", "shade": "Bubblegum Pink", "quantity": 22}, {"id": "variant_7", "shade": "Deep Berry", "quantity": 15}]'::jsonb,
    true,
    'Fenty Beauty',
    true,
    'Carnauba Wax, Beeswax, Vitamin E, Jojoba Oil',
    true,
    '2026-06-30',
    true,
    12.00,
    'g',
    true,
    '{"length": 2, "width": 2, "height": 8, "unit": "cm"}'::jsonb,
    true,
    'Wax, Oil, Pigment'
);

-- Fashion Category (8512361f-a155-485e-91a6-88814231c7ad)
INSERT INTO products (
    user_id, category_id, name, description, image_urls, price, quantity, status,
    has_variants, variants, has_size_chart, size_chart_image, has_brand, brand,
    has_material, material, has_care_instructions, care_instructions,
    has_weight, weight, weight_unit, has_dimensions, dimensions
) VALUES 
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '8512361f-a155-485e-91a6-88814231c7ad',
    'Classic White T-Shirt',
    'Premium cotton t-shirt with a relaxed fit. Perfect for everyday wear. Made from 100% organic cotton.',
    '["https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=300&fit=crop&q=80"]',
    24.99,
    50,
    'active',
    true,
    '[{"id": "variant_8", "size": "XS", "color": "Pure White", "quantity": 15}, {"id": "variant_9", "size": "S", "color": "Cream White", "quantity": 20}, {"id": "variant_10", "size": "M", "color": "Off White", "quantity": 25}, {"id": "variant_11", "size": "L", "color": "Pearl White", "quantity": 18}, {"id": "variant_12", "size": "XL", "color": "Ivory White", "quantity": 12}]'::jsonb,
    true,
    'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=300&fit=crop',
    true,
    'Uniqlo',
    true,
    '100% Organic Cotton',
    true,
    'Machine wash cold, tumble dry low, do not bleach',
    true,
    180.00,
    'g',
    true,
    '{"length": 70, "width": 50, "height": 1, "unit": "cm"}'::jsonb
),
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    '8512361f-a155-485e-91a6-88814231c7ad',
    'Denim Jacket',
    'Classic blue denim jacket with vintage wash. Features button closure and chest pockets.',
    '["https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=300&fit=crop&q=80"]',
    79.99,
    20,
    'active',
    true,
    '[{"id": "variant_13", "size": "S", "color": "Classic Blue", "quantity": 8}, {"id": "variant_14", "size": "M", "color": "Dark Blue", "quantity": 12}, {"id": "variant_15", "size": "L", "color": "Navy Blue", "quantity": 10}, {"id": "variant_16", "size": "XL", "color": "Midnight Blue", "quantity": 6}]'::jsonb,
    true,
    'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=300&fit=crop',
    true,
    'Levi''s',
    true,
    '100% Cotton Denim',
    true,
    'Machine wash cold, hang dry, do not bleach',
    true,
    600.00,
    'g',
    true,
    '{"length": 65, "width": 55, "height": 2, "unit": "cm"}'::jsonb
);

-- Fitness Category (a31eb403-2b04-4609-b6f6-459bfbcbbfce)
INSERT INTO products (
    user_id, category_id, name, description, image_urls, price, quantity, status,
    has_brand, brand, has_weight, weight, weight_unit,
    has_dimensions, dimensions, has_material, material
) VALUES 
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    'a31eb403-2b04-4609-b6f6-459bfbcbbfce',
    'Adjustable Dumbbells Set',
    'Pair of adjustable dumbbells with weight range from 5-25 lbs each. Perfect for home workouts.',
    '["https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=300&fit=crop&q=80"]',
    149.99,
    12,
    'active',
    true,
    'Bowflex',
    true,
    11340.00,
    'g',
    true,
    '{"length": 40, "width": 20, "height": 15, "unit": "cm"}'::jsonb,
    true,
    'Steel, Rubber, Plastic'
),
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    'a31eb403-2b04-4609-b6f6-459bfbcbbfce',
    'Yoga Mat Premium',
    'Non-slip yoga mat with excellent grip and cushioning. Eco-friendly and lightweight design.',
    '["https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=300&fit=crop&q=80"]',
    39.99,
    25,
    'active',
    true,
    'Lululemon',
    true,
    1200.00,
    'g',
    true,
    '{"length": 180, "width": 60, "height": 0.5, "unit": "cm"}'::jsonb,
    true,
    'TPE (Thermoplastic Elastomer)'
);

-- Sports Category (fd5807c6-46e5-455e-80dd-b12fe2516c06)
INSERT INTO products (
    user_id, category_id, name, description, image_urls, price, quantity, status,
    has_brand, brand, has_weight, weight, weight_unit,
    has_dimensions, dimensions, has_material, material
) VALUES 
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    'fd5807c6-46e5-455e-80dd-b12fe2516c06',
    'Basketball Official Size 7',
    'Official size and weight basketball for indoor and outdoor play. Premium leather construction.',
    '["https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=400&h=300&fit=crop&q=80"]',
    29.99,
    15,
    'active',
    true,
    'Spalding',
    true,
    600.00,
    'g',
    true,
    '{"length": 24, "width": 24, "height": 24, "unit": "cm"}'::jsonb,
    true,
    'Leather, Rubber'
),
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    'fd5807c6-46e5-455e-80dd-b12fe2516c06',
    'Running Shoes',
    'Lightweight running shoes with responsive cushioning and breathable upper. Perfect for daily runs.',
    '["https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=400&h=300&fit=crop&q=80"]',
    129.99,
    22,
    'active',
    true,
    'Nike',
    true,
    280.00,
    'g',
    true,
    '{"length": 32, "width": 12, "height": 10, "unit": "cm"}'::jsonb,
    true,
    'Mesh, Foam, Rubber'
);

-- Stationery Category (fe268d8e-e74b-4f73-a7b4-ebdd2eb3e35f)
INSERT INTO products (
    user_id, category_id, name, description, image_urls, price, quantity, status,
    has_brand, brand, has_weight, weight, weight_unit,
    has_dimensions, dimensions, has_material, material
) VALUES 
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    'fe268d8e-e74b-4f73-a7b4-ebdd2eb3e35f',
    'Premium Notebook Set',
    'Set of 3 hardcover notebooks with dotted pages. Perfect for bullet journaling and note-taking.',
    '["https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop&q=80"]',
    24.99,
    35,
    'active',
    true,
    'Moleskine',
    true,
    450.00,
    'g',
    true,
    '{"length": 21, "width": 13, "height": 1.5, "unit": "cm"}'::jsonb,
    true,
    'Paper, Cardboard, Elastic'
),
(
    '2dfc15fb-cb67-4029-ba6a-b15f2df7df02',
    'fe268d8e-e74b-4f73-a7b4-ebdd2eb3e35f',
    'Professional Pen Set',
    'Set of 5 premium ballpoint pens in different colors. Smooth writing experience with ergonomic design.',
    '["https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop", "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop&q=80"]',
    19.99,
    40,
    'active',
    true,
    'Pilot',
    true,
    50.00,
    'g',
    true,
    '{"length": 14, "width": 1, "height": 1, "unit": "cm"}'::jsonb,
    true,
    'Plastic, Metal, Ink'
);