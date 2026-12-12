-- Storage buckets + RLS for InstylHub (qtblgcipsbemiichpvjq)
-- Mirrors policies from old project zcfdficqeguqkkqvhxps

-- Buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', true, 10485760,
    ARRAY['image/jpeg','image/png','image/webp','image/gif','image/jpg']),
  ('product-videos', 'product-videos', true, 52428800,
    ARRAY['video/mp4','video/quicktime','video/x-msvideo','video/webm','video/3gpp','video/x-ms-wmv','video/avi','video/x-flv']),
  ('category-images', 'category-images', true, null, null),
  ('homepage-images', 'homepage-images', true, null, null),
  ('homepage-banner-images', 'homepage-banner-images', true, null, null),
  ('homepage-background-images', 'homepage-background-images', true, null, null),
  ('promotion-images', 'promotion-images', true, null, null),
  ('merchant-logos', 'merchant-logos', true, null, null),
  ('subcategory-images', 'subcategory-images', true, null, null),
  ('user-avatars', 'user-avatars', true, null, null)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop + recreate policies (idempotent)
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', r.policyname);
  END LOOP;
END $$;

-- Public read
CREATE POLICY "Anyone can view product images" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');
CREATE POLICY "Allow public access to product images" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');
CREATE POLICY "Videos are publicly viewable" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-videos');
CREATE POLICY "Anyone can view category images" ON storage.objects
  FOR SELECT USING (bucket_id = 'category-images');
CREATE POLICY "Anyone can view merchant logos" ON storage.objects
  FOR SELECT USING (bucket_id = 'merchant-logos');
CREATE POLICY "Anyone can view subcategory images" ON storage.objects
  FOR SELECT USING (bucket_id = 'subcategory-images');
CREATE POLICY "Anyone can view user avatars" ON storage.objects
  FOR SELECT USING (bucket_id = 'user-avatars');
CREATE POLICY "Allow public read access to homepage-images" ON storage.objects
  FOR SELECT USING (bucket_id = 'homepage-images');
CREATE POLICY "Allow public read access to homepage-banner-images" ON storage.objects
  FOR SELECT USING (bucket_id = 'homepage-banner-images');
CREATE POLICY "Allow public read access to homepage-background-images" ON storage.objects
  FOR SELECT USING (bucket_id = 'homepage-background-images');
CREATE POLICY "Allow public read access to promotion-images" ON storage.objects
  FOR SELECT USING (bucket_id = 'promotion-images');

-- Authenticated uploads (generic)
CREATE POLICY "Authenticated users can upload product images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'product-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated users to upload product images" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'product-images'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = 'products'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );
CREATE POLICY "Users can upload their own videos" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'product-videos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can upload category images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'category-images' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can upload merchant logos" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'merchant-logos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can upload subcategory images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'subcategory-images' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can upload user avatars" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'user-avatars' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated uploads to homepage-images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'homepage-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated uploads to homepage-banner-images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'homepage-banner-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated uploads to homepage-background-images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'homepage-background-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated uploads to promotion-images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'promotion-images' AND auth.role() = 'authenticated');

-- Authenticated updates
CREATE POLICY "Authenticated users can update product images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'product-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow users to update their own product images" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'product-images' AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = 'products'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );
CREATE POLICY "Users can update their own videos" ON storage.objects
  FOR UPDATE USING (bucket_id = 'product-videos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can update category images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'category-images' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can update merchant logos" ON storage.objects
  FOR UPDATE USING (bucket_id = 'merchant-logos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can update subcategory images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'subcategory-images' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can update user avatars" ON storage.objects
  FOR UPDATE USING (bucket_id = 'user-avatars' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated updates to homepage-images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'homepage-images' AND auth.role() = 'authenticated')
  WITH CHECK (bucket_id = 'homepage-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated updates to homepage-banner-images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'homepage-banner-images' AND auth.role() = 'authenticated')
  WITH CHECK (bucket_id = 'homepage-banner-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated updates to homepage-background-images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'homepage-background-images' AND auth.role() = 'authenticated')
  WITH CHECK (bucket_id = 'homepage-background-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated updates to promotion-images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'promotion-images' AND auth.role() = 'authenticated')
  WITH CHECK (bucket_id = 'promotion-images' AND auth.role() = 'authenticated');

-- Authenticated deletes
CREATE POLICY "Authenticated users can delete product images" ON storage.objects
  FOR DELETE USING (bucket_id = 'product-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow users to delete their own product images" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'product-images' AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = 'products'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );
CREATE POLICY "Users can delete their own videos" ON storage.objects
  FOR DELETE USING (bucket_id = 'product-videos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can delete category images" ON storage.objects
  FOR DELETE USING (bucket_id = 'category-images' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can delete merchant logos" ON storage.objects
  FOR DELETE USING (bucket_id = 'merchant-logos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can delete subcategory images" ON storage.objects
  FOR DELETE USING (bucket_id = 'subcategory-images' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can delete user avatars" ON storage.objects
  FOR DELETE USING (bucket_id = 'user-avatars' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated deletes to homepage-images" ON storage.objects
  FOR DELETE USING (bucket_id = 'homepage-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated deletes to homepage-banner-images" ON storage.objects
  FOR DELETE USING (bucket_id = 'homepage-banner-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated deletes to homepage-background-images" ON storage.objects
  FOR DELETE USING (bucket_id = 'homepage-background-images' AND auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated deletes to promotion-images" ON storage.objects
  FOR DELETE USING (bucket_id = 'promotion-images' AND auth.role() = 'authenticated');
