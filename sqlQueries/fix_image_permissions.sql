-- Fix Product Images Storage Permissions
-- Run this in Supabase SQL Editor to fix image upload and display issues,
-- including "new row violates row-level security policy" on upload.
-- This ensures the bucket is public and has proper RLS policies.

-- Step 1: Ensure the bucket exists and is public
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true, -- Make it public
  10485760, -- 10MB limit (increased from 5MB)
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/jpg']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/jpg'];

-- Step 2: Drop all existing policies to start fresh
DROP POLICY IF EXISTS "Allow authenticated users to upload product images" ON storage.objects;
DROP POLICY IF EXISTS "Allow public access to product images" ON storage.objects;
DROP POLICY IF EXISTS "Allow users to update their own product images" ON storage.objects;
DROP POLICY IF EXISTS "Allow users to delete their own product images" ON storage.objects;
DROP POLICY IF EXISTS "Allow all uploads to product images" ON storage.objects;
DROP POLICY IF EXISTS "Allow all to view product images" ON storage.objects;
DROP POLICY IF EXISTS "Allow all to update product images" ON storage.objects;
DROP POLICY IF EXISTS "Allow all to delete product images" ON storage.objects;

-- Step 3: Create policies for INSERT (upload)
-- Allow authenticated users to upload images to their own folder
CREATE POLICY "Allow authenticated users to upload product images" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'product-images' 
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = 'products'
  AND (storage.foldername(name))[2] = auth.uid()::text
);

-- Step 4: Create policy for SELECT (view/download) - PUBLIC ACCESS
-- This is critical for images to display properly
CREATE POLICY "Allow public access to product images" ON storage.objects
FOR SELECT USING (
  bucket_id = 'product-images'
);

-- Step 5: Create policy for UPDATE
-- Allow users to update their own images
CREATE POLICY "Allow users to update their own product images" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'product-images'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = 'products'
  AND (storage.foldername(name))[2] = auth.uid()::text
);

-- Step 6: Create policy for DELETE
-- Allow users to delete their own images
CREATE POLICY "Allow users to delete their own product images" ON storage.objects
FOR DELETE USING (
  bucket_id = 'product-images'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = 'products'
  AND (storage.foldername(name))[2] = auth.uid()::text
);

-- Step 7: Verify the bucket configuration
SELECT 
  id, 
  name, 
  public, 
  file_size_limit, 
  allowed_mime_types,
  created_at,
  updated_at
FROM storage.buckets 
WHERE id = 'product-images';

-- Step 8: Check existing policies
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'objects'
  AND policyname LIKE '%product%image%'
ORDER BY policyname;

-- Step 9: Check if RLS is enabled on storage.objects
SELECT 
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables
WHERE schemaname = 'storage'
  AND tablename = 'objects';

