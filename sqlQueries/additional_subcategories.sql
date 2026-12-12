-- Additional subcategories for comprehensive testing
-- This file adds more subcategories to all existing categories

-- Fashion subcategories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Evening Wear' FROM categories c WHERE c.name = 'Fashion'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Accessories' FROM categories c WHERE c.name = 'Fashion'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Footwear' FROM categories c WHERE c.name = 'Fashion'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Jewelry' FROM categories c WHERE c.name = 'Fashion'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Bags & Handbags' FROM categories c WHERE c.name = 'Fashion'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Swimwear' FROM categories c WHERE c.name = 'Fashion'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Underwear & Lingerie' FROM categories c WHERE c.name = 'Fashion'
ON CONFLICT (category_id, name) DO NOTHING;

-- Fitness subcategories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Running' FROM categories c WHERE c.name = 'Fitness'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Cycling' FROM categories c WHERE c.name = 'Fitness'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Swimming' FROM categories c WHERE c.name = 'Fitness'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'CrossFit' FROM categories c WHERE c.name = 'Fitness'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Dance' FROM categories c WHERE c.name = 'Fitness'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Martial Arts' FROM categories c WHERE c.name = 'Fitness'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Fitness Accessories' FROM categories c WHERE c.name = 'Fitness'
ON CONFLICT (category_id, name) DO NOTHING;

-- Living subcategories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Bedroom' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Living Room' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Bathroom' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Office' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Outdoor' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Storage' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Lighting' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Rugs & Carpets' FROM categories c WHERE c.name = 'Living'
ON CONFLICT (category_id, name) DO NOTHING;

-- Games subcategories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Mobile Games' FROM categories c WHERE c.name = 'Games'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'PC Games' FROM categories c WHERE c.name = 'Games'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Console Games' FROM categories c WHERE c.name = 'Games'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Card Games' FROM categories c WHERE c.name = 'Games'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Puzzle Games' FROM categories c WHERE c.name = 'Games'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Strategy Games' FROM categories c WHERE c.name = 'Games'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Role-Playing Games' FROM categories c WHERE c.name = 'Games'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Gaming Accessories' FROM categories c WHERE c.name = 'Games'
ON CONFLICT (category_id, name) DO NOTHING;

-- Stationery subcategories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Notebooks & Journals' FROM categories c WHERE c.name = 'Stationery'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Pens & Pencils' FROM categories c WHERE c.name = 'Stationery'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Markers & Highlighters' FROM categories c WHERE c.name = 'Stationery'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Paper & Cardstock' FROM categories c WHERE c.name = 'Stationery'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Stickers & Decals' FROM categories c WHERE c.name = 'Stationery'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Tape & Adhesives' FROM categories c WHERE c.name = 'Stationery'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Desk Organizers' FROM categories c WHERE c.name = 'Stationery'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Planners & Calendars' FROM categories c WHERE c.name = 'Stationery'
ON CONFLICT (category_id, name) DO NOTHING;

-- Electronics subcategories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Tablets' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Desktop Computers' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Gaming Consoles' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Audio Equipment' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Cameras & Photography' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Smart Home' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Wearable Technology' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'TVs & Home Theater' FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (category_id, name) DO NOTHING;

-- Beauty subcategories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Skincare' FROM categories c WHERE c.name = 'Beauty'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Makeup' FROM categories c WHERE c.name = 'Beauty'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Hair Care' FROM categories c WHERE c.name = 'Beauty'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Fragrances' FROM categories c WHERE c.name = 'Beauty'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Nail Care' FROM categories c WHERE c.name = 'Beauty'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Bath & Body' FROM categories c WHERE c.name = 'Beauty'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Beauty Tools' FROM categories c WHERE c.name = 'Beauty'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Men\'s Grooming' FROM categories c WHERE c.name = 'Beauty'
ON CONFLICT (category_id, name) DO NOTHING;

-- Sports subcategories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Football' FROM categories c WHERE c.name = 'Sports'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Basketball' FROM categories c WHERE c.name = 'Sports'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Tennis' FROM categories c WHERE c.name = 'Sports'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Golf' FROM categories c WHERE c.name = 'Sports'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Soccer' FROM categories c WHERE c.name = 'Sports'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Cricket' FROM categories c WHERE c.name = 'Sports'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Swimming' FROM categories c WHERE c.name = 'Sports'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Outdoor Sports' FROM categories c WHERE c.name = 'Sports'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Sports Equipment' FROM categories c WHERE c.name = 'Sports'
ON CONFLICT (category_id, name) DO NOTHING;

-- Books subcategories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Fiction' FROM categories c WHERE c.name = 'Books'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Non-Fiction' FROM categories c WHERE c.name = 'Books'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Biography & Memoir' FROM categories c WHERE c.name = 'Books'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Self-Help' FROM categories c WHERE c.name = 'Books'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Business & Economics' FROM categories c WHERE c.name = 'Books'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Science & Technology' FROM categories c WHERE c.name = 'Books'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'History' FROM categories c WHERE c.name = 'Books'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Children\'s Books' FROM categories c WHERE c.name = 'Books'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Academic & Textbooks' FROM categories c WHERE c.name = 'Books'
ON CONFLICT (category_id, name) DO NOTHING;

-- Home & Garden subcategories
INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Garden Tools' FROM categories c WHERE c.name = 'Home & Garden'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Plants & Seeds' FROM categories c WHERE c.name = 'Home & Garden'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Outdoor Furniture' FROM categories c WHERE c.name = 'Home & Garden'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'BBQ & Grilling' FROM categories c WHERE c.name = 'Home & Garden'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Pools & Spas' FROM categories c WHERE c.name = 'Home & Garden'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Pest Control' FROM categories c WHERE c.name = 'Home & Garden'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Irrigation' FROM categories c WHERE c.name = 'Home & Garden'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Garden Decor' FROM categories c WHERE c.name = 'Home & Garden'
ON CONFLICT (category_id, name) DO NOTHING;

INSERT INTO subcategories (category_id, name) 
SELECT c.id, 'Landscaping' FROM categories c WHERE c.name = 'Home & Garden'
ON CONFLICT (category_id, name) DO NOTHING;

-- Display summary of subcategories added
SELECT 
    c.name as category_name,
    COUNT(s.id) as subcategory_count
FROM categories c
LEFT JOIN subcategories s ON c.id = s.category_id
GROUP BY c.id, c.name
ORDER BY c.name;
