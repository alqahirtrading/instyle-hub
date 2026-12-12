-- Insert sample categories for the search functionality
-- Run this script in your Supabase SQL editor to populate the categories table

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

-- Verify the categories were inserted
SELECT * FROM categories ORDER BY name;
