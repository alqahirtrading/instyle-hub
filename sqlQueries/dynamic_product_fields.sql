-- Migration to add dynamic product fields to existing products table
-- Run this after the main products.sql schema

-- Add dynamic product attributes to existing products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS has_sizes BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS sizes JSONB DEFAULT '[]'::jsonb;
ALTER TABLE products ADD COLUMN IF NOT EXISTS size_chart_image TEXT;

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_colors BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS colors JSONB DEFAULT '[]'::jsonb;

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_dimensions BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS dimensions JSONB DEFAULT '{}'::jsonb;

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_weight BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS weight DECIMAL(8,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS weight_unit VARCHAR(10) DEFAULT 'g';

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_material BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS material VARCHAR(255);

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_brand BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS brand VARCHAR(255);

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_model BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS model VARCHAR(255);

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_warranty BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS warranty_period INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS warranty_description TEXT;

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_specifications BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS specifications JSONB DEFAULT '{}'::jsonb;

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_care_instructions BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS care_instructions TEXT;

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_ingredients BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS ingredients TEXT;

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_expiry_date BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS expiry_date DATE;

ALTER TABLE products ADD COLUMN IF NOT EXISTS has_condition BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS condition VARCHAR(50);

-- Create indexes for better performance on dynamic fields
CREATE INDEX IF NOT EXISTS idx_products_has_sizes ON products(has_sizes);
CREATE INDEX IF NOT EXISTS idx_products_has_colors ON products(has_colors);
CREATE INDEX IF NOT EXISTS idx_products_has_brand ON products(has_brand);
CREATE INDEX IF NOT EXISTS idx_products_condition ON products(condition);
CREATE INDEX IF NOT EXISTS idx_products_expiry_date ON products(expiry_date);

-- Create GIN indexes for JSONB fields
CREATE INDEX IF NOT EXISTS idx_products_sizes ON products USING GIN(sizes);
CREATE INDEX IF NOT EXISTS idx_products_colors ON products USING GIN(colors);
CREATE INDEX IF NOT EXISTS idx_products_dimensions ON products USING GIN(dimensions);
CREATE INDEX IF NOT EXISTS idx_products_specifications ON products USING GIN(specifications);
