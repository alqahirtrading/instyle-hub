-- Update storage policies to allow all access (including unauthenticated users)
-- This is a more permissive policy for testing and development

-- First, drop all existing policies for the product-images bucket
DROP POLICY IF EXISTS "Allow authenticated users to upload product images" ON storage.objects;
DROP POLICY IF EXISTS "Allow public access to product images" ON storage.objects;
DROP POLICY IF EXISTS "Allow users to update their own product images" ON storage.objects;
DROP POLICY IF EXISTS "Allow users to delete their own product images" ON storage.objects;

-- Create new permissive policies that allow all operations for everyone

-- Policy to allow anyone to upload images (including unauthenticated users)
CREATE POLICY "Allow all uploads to product images" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'product-images'
);

-- Policy to allow anyone to view all product images (public access)
CREATE POLICY "Allow all to view product images" ON storage.objects
FOR SELECT USING (
  bucket_id = 'product-images'
);

-- Policy to allow anyone to update any product images
CREATE POLICY "Allow all to update product images" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'product-images'
);

-- Policy to allow anyone to delete any product images
CREATE POLICY "Allow all to delete product images" ON storage.objects
FOR DELETE USING (
  bucket_id = 'product-images'
);

-- Also ensure the bucket is public
UPDATE storage.buckets 
SET public = true 
WHERE id = 'product-images';

-- Verify the bucket exists and is public
SELECT 
  id, 
  name, 
  public, 
  file_size_limit, 
  allowed_mime_types 
FROM storage.buckets 
WHERE id = 'product-images';
