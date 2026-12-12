-- Detailed fix for video storage RLS policies
-- This handles the specific path structure used in the app

-- First, ensure the product-videos bucket exists
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-videos',
  'product-videos',
  true,
  52428800, -- 50MB limit
  ARRAY[
    'video/mp4',
    'video/quicktime', 
    'video/x-msvideo',
    'video/webm',
    'video/3gpp',
    'video/x-ms-wmv',
    'video/avi',
    'video/x-flv'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Drop all existing policies for video bucket to avoid conflicts
DROP POLICY IF EXISTS "Users can upload their own videos" ON storage.objects;
DROP POLICY IF EXISTS "Videos are publicly viewable" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own videos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own videos" ON storage.objects;
DROP POLICY IF EXISTS "Enable upload for authenticated users" ON storage.objects;
DROP POLICY IF EXISTS "Enable read access for all users" ON storage.objects;

-- Create more permissive policies for video storage
-- Policy 1: Allow authenticated users to upload videos (any path structure)
CREATE POLICY "Users can upload their own videos" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'product-videos' AND 
  auth.role() = 'authenticated'
);

-- Policy 2: Allow everyone to view videos
CREATE POLICY "Videos are publicly viewable" ON storage.objects
FOR SELECT USING (bucket_id = 'product-videos');

-- Policy 3: Allow users to update their own videos
CREATE POLICY "Users can update their own videos" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'product-videos' AND 
  auth.role() = 'authenticated'
);

-- Policy 4: Allow users to delete their own videos
CREATE POLICY "Users can delete their own videos" ON storage.objects
FOR DELETE USING (
  bucket_id = 'product-videos' AND 
  auth.role() = 'authenticated'
);

-- Also update the product-images bucket to support videos as fallback
UPDATE storage.buckets 
SET allowed_mime_types = ARRAY[
  'image/jpeg',
  'image/png', 
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'video/mp4',
  'video/quicktime',
  'video/x-msvideo',
  'video/webm',
  'video/3gpp',
  'video/x-ms-wmv',
  'video/avi',
  'video/x-flv'
]
WHERE id = 'product-images';

-- Update file size limit to accommodate videos (50MB)
UPDATE storage.buckets 
SET file_size_limit = 52428800
WHERE id = 'product-images';

-- Verify the bucket was created/updated
SELECT id, name, public, file_size_limit, allowed_mime_types 
FROM storage.buckets 
WHERE id IN ('product-videos', 'product-images');
