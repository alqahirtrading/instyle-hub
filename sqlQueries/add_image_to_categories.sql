-- Add image column to categories table (only if it doesn't exist)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'categories' 
        AND column_name = 'image'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.categories ADD COLUMN image TEXT;
        COMMENT ON COLUMN public.categories.image IS 'URL or path to the category image';
    END IF;
END $$;

-- Update existing categories with real dummy images
UPDATE public.categories SET image = 'https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?w=400&h=300&fit=crop' WHERE name = 'Games';
UPDATE public.categories SET image = 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop' WHERE name = 'Living';
UPDATE public.categories SET image = 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&h=300&fit=crop' WHERE name = 'Books';
UPDATE public.categories SET image = 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&h=300&fit=crop' WHERE name = 'Electronics';
UPDATE public.categories SET image = 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop' WHERE name = 'Home & Garden';
UPDATE public.categories SET image = 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=400&h=300&fit=crop' WHERE name = 'Beauty';
UPDATE public.categories SET image = 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=300&fit=crop' WHERE name = 'Fashion';
UPDATE public.categories SET image = 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=300&fit=crop' WHERE name = 'Fitness';
UPDATE public.categories SET image = 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=400&h=300&fit=crop' WHERE name = 'Sports';
UPDATE public.categories SET image = 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop' WHERE name = 'Stationery';
